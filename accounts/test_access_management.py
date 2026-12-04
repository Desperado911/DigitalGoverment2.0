from django.contrib.auth import get_user_model
from django.test import TestCase, Client, override_settings
from rest_framework.test import APIClient
from rest_framework_simplejwt.tokens import AccessToken, RefreshToken

from people.models import Person, StatusHistory


User = get_user_model()
PASSWORD = 'Personal-Access-2026!'


@override_settings(PASSWORD_HASHERS=['django.contrib.auth.hashers.MD5PasswordHasher'])
class AccountAccessTests(TestCase):
    def setUp(self):
        self.owner = User.objects.create_user(username='owner', password=PASSWORD, is_superuser=True, is_staff=True)
        self.api = APIClient()
        self.api.force_authenticate(self.owner)

    def user(self, username='employee', role='volunteer'):
        person = Person.objects.create(full_name=username)
        StatusHistory.objects.create(person=person, status=role)
        person.refresh_from_db()
        return User.objects.create_user(username=username, password=PASSWORD, person=person, can_manage_accounts=role == 'admin')

    def pair(self, user):
        client = APIClient()
        response = client.post('/api/token/', {'username': user.username, 'password': PASSWORD}, format='json')
        self.assertEqual(response.status_code, 200, response.data)
        return response.data

    def me_with_token(self, token):
        client = APIClient()
        client.credentials(HTTP_AUTHORIZATION='Bearer ' + token)
        return client.get('/api/me/')

    def test_create_personal_admin_then_manage_without_shared_login(self):
        response = self.api.post('/api/accounts/', {
            'username': 'personal_admin', 'full_name': 'Личный администратор',
            'password': PASSWORD, 'role': 'admin', 'can_accept_tasks': True, 'can_manage_accounts': True,
        }, format='json')
        self.assertEqual(response.status_code, 201, response.data)
        self.assertNotIn('password', response.data)
        user = User.objects.get(username='personal_admin')
        self.assertFalse(user.is_superuser)
        self.assertTrue(user.is_staff)
        self.assertEqual(user.person.current_status, 'admin')
        pair = self.pair(user)
        client = APIClient()
        client.credentials(HTTP_AUTHORIZATION='Bearer ' + pair['access'])
        self.assertTrue(client.get('/api/me/').data['can_manage_users'])
        self.assertEqual(client.get('/api/accounts/').status_code, 200)
        employee = client.post('/api/accounts/', {
            'username': 'new_employee', 'full_name': 'Сотрудник', 'password': PASSWORD, 'role': 'intern',
            'is_superuser': True,
        }, format='json')
        self.assertEqual(employee.status_code, 201, employee.data)
        self.assertFalse(User.objects.get(username='new_employee').is_superuser)

    def test_deactivation_revokes_access_refresh_and_prevents_old_tokens_after_reactivation(self):
        user = self.user()
        pair = self.pair(user)
        self.assertEqual(self.me_with_token(pair['access']).status_code, 200)
        response = self.api.patch(f'/api/accounts/{user.pk}/', {'is_active': False}, format='json')
        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(self.me_with_token(pair['access']).status_code, 401)
        self.assertEqual(APIClient().post('/api/token/refresh/', {'refresh': pair['refresh']}).status_code, 401)
        self.assertEqual(APIClient().post('/api/token/', {'username': user.username, 'password': PASSWORD}).status_code, 401)
        self.api.patch(f'/api/accounts/{user.pk}/', {'is_active': True}, format='json')
        self.assertEqual(self.me_with_token(pair['access']).status_code, 401)
        self.assertEqual(APIClient().post('/api/token/refresh/', {'refresh': pair['refresh']}).status_code, 401)
        self.assertEqual(self.me_with_token(self.pair(user)['access']).status_code, 200)
        self.assertTrue(User.objects.filter(pk=user.pk).exists())

    def test_revoke_blocks_legacy_tokens_and_django_sessions_without_changing_password(self):
        user = self.user()
        legacy = RefreshToken.for_user(user)
        browser = Client()
        browser.force_login(user)
        old_hash = user.password
        self.assertEqual(self.me_with_token(str(legacy.access_token)).status_code, 200)
        self.assertEqual(self.api.post(f'/api/accounts/{user.pk}/revoke-sessions/').status_code, 200)
        user.refresh_from_db()
        self.assertEqual(user.password, old_hash)
        self.assertEqual(self.me_with_token(str(legacy.access_token)).status_code, 401)
        self.assertEqual(APIClient().post('/api/token/refresh/', {'refresh': str(legacy)}).status_code, 401)
        self.assertIn(browser.get('/api/me/').status_code, (401, 403))
        self.assertEqual(self.me_with_token(self.pair(user)['access']).status_code, 200)

    def test_password_change_invalidates_previous_tokens_including_django_admin_reset(self):
        user = self.user()
        pair = self.pair(user)
        user.set_password('Changed-Password-2026!')
        user.save()
        self.assertEqual(self.me_with_token(pair['access']).status_code, 401)
        self.assertEqual(APIClient().post('/api/token/refresh/', {'refresh': pair['refresh']}).status_code, 401)

    def test_non_admin_cannot_manage_or_escalate_accounts(self):
        for role in ('volunteer', 'intern', 'consultant', 'chief'):
            user = self.user(username=role, role=role)
            api = APIClient()
            api.force_authenticate(user)
            self.assertEqual(api.get('/api/accounts/').status_code, 403)
            self.assertEqual(api.patch(f'/api/accounts/{self.owner.pk}/', {'is_active': False}).status_code, 403)
            self.assertEqual(api.post(f'/api/accounts/{self.owner.pk}/revoke-sessions/').status_code, 403)
        self.assertIn(APIClient().get('/api/accounts/').status_code, (401, 403))

    def test_cannot_disable_demote_or_delete_self_or_edit_superuser_as_regular_admin(self):
        self.assertEqual(self.api.patch(f'/api/accounts/{self.owner.pk}/', {'is_active': False}).status_code, 400)
        self.assertEqual(self.api.patch(f'/api/accounts/{self.owner.pk}/', {'role': 'volunteer'}).status_code, 400)
        self.assertEqual(self.api.delete(f'/api/accounts/{self.owner.pk}/').status_code, 405)
        self.assertEqual(self.api.post(f'/api/accounts/{self.owner.pk}/revoke-sessions/').status_code, 400)
        admin = self.user(username='admin', role='admin')
        self.api.force_authenticate(admin)
        self.assertEqual(self.api.patch(f'/api/accounts/{self.owner.pk}/', {'password': PASSWORD}).status_code, 400)
        self.assertEqual(self.api.post(f'/api/accounts/{self.owner.pk}/revoke-sessions/').status_code, 400)

    def test_role_change_preserves_history_and_revokes_existing_tokens(self):
        user = self.user()
        pair = self.pair(user)
        response = self.api.patch(f'/api/accounts/{user.pk}/', {'role': 'consultant', 'full_name': 'Новое имя'}, format='json')
        self.assertEqual(response.status_code, 200, response.data)
        user.refresh_from_db()
        self.assertEqual(user.person.current_status, 'consultant')
        self.assertEqual(user.person.full_name, 'Новое имя')
        self.assertEqual(user.person.status_history.count(), 2)
        self.assertEqual(self.me_with_token(pair['access']).status_code, 401)
        self.assertTrue(self.me_with_token(self.pair(user)['access']).data['is_consultant_or_above'])

    def test_password_required_and_no_credentials_leaked(self):
        data = {'username': 'bad', 'full_name': 'Без пароля', 'role': 'intern'}
        before = Person.objects.count()
        self.assertEqual(self.api.post('/api/accounts/', data).status_code, 400)
        self.assertEqual(self.api.post('/api/accounts/', {**data, 'password': 'short'}).status_code, 400)
        self.assertEqual(self.api.post('/api/accounts/', {**data, 'password': '1111111111111111'}).status_code, 400)
        self.assertEqual(Person.objects.count(), before)
        listed = self.api.get('/api/accounts/').data
        self.assertNotIn('password', listed[0])
        self.assertNotIn('auth_version', listed[0])

    def test_deleted_user_refresh_fails_cleanly(self):
        user = self.user()
        pair = self.pair(user)
        user.delete()
        self.assertEqual(APIClient().post('/api/token/refresh/', {'refresh': pair['refresh']}).status_code, 401)

    def test_chief_cannot_promote_self_through_person_status_api(self):
        chief = self.user(username='chief_status', role='chief')
        self.api.force_authenticate(chief)
        response = self.api.post('/api/status-history/', {
            'person': chief.person_id, 'status': 'admin', 'start_date': '2026-12-04',
        }, format='json')
        self.assertEqual(response.status_code, 400, response.data)
        chief.person.refresh_from_db()
        self.assertEqual(chief.person.current_status, 'chief')

    def test_account_cannot_be_deleted_via_person(self):
        user = self.user()
        response = self.api.delete(f'/api/persons/{user.person_id}/')
        self.assertEqual(response.status_code, 400, response.data)
        self.assertTrue(User.objects.filter(pk=user.pk).exists())

    def test_stale_account_save_cannot_undo_session_revocation(self):
        user = self.user()
        pair = self.pair(user)
        self.api.post(f'/api/accounts/{user.pk}/revoke-sessions/')
        user.first_name = 'Updated later'
        user.save()
        self.assertEqual(self.me_with_token(pair['access']).status_code, 401)

    def test_status_change_from_admin_model_revokes_previous_tokens(self):
        user = self.user()
        pair = self.pair(user)
        StatusHistory.objects.create(person=user.person, status='consultant')
        self.assertEqual(self.me_with_token(pair['access']).status_code, 401)

    def test_director_and_program_lead_can_disable_others_but_not_owner(self):
        employee = self.user()
        for role in ('director', 'program_lead'):
            manager = self.user(username=role, role=role)
            manager.can_manage_accounts = True
            manager.save()
            self.api.force_authenticate(manager)
            self.assertEqual(self.api.get('/api/accounts/').status_code, 200)
            response = self.api.patch(f'/api/accounts/{employee.pk}/', {'is_active': False}, format='json')
            self.assertEqual(response.status_code, 200, response.data)
            self.assertEqual(self.api.patch(f'/api/accounts/{self.owner.pk}/', {'is_active': False}).status_code, 400)
            self.assertEqual(self.api.patch(f'/api/accounts/{self.owner.pk}/', {'password': PASSWORD}).status_code, 400)
            self.assertEqual(self.api.post(f'/api/accounts/{self.owner.pk}/revoke-sessions/').status_code, 400)
            self.assertEqual(self.api.patch(f'/api/accounts/{employee.pk}/', {'can_manage_accounts': True}).status_code, 400)

    def test_title_alone_does_not_grant_account_management(self):
        director = self.user(role='director')
        self.api.force_authenticate(director)
        self.assertEqual(self.api.get('/api/accounts/').status_code, 403)

    def test_reducing_top_access_revokes_tokens(self):
        user = self.user(role='admin')
        pair = self.pair(user)
        response = self.api.patch(f'/api/accounts/{user.pk}/', {'can_manage_accounts': False}, format='json')
        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(self.me_with_token(pair['access']).status_code, 401)


@override_settings(PASSWORD_HASHERS=['django.contrib.auth.hashers.MD5PasswordHasher'])
class StaffSetupTests(TestCase):
    def setUp(self):
        self.owner = User.objects.create_user(username='Desperado', password=PASSWORD, is_superuser=True)

    def test_setup_preserves_owner_and_is_idempotent(self):
        from tempfile import TemporaryDirectory
        from pathlib import Path
        from io import StringIO
        from django.core.management import call_command
        from accounts.staff_plan import STAFF_ACCOUNT_PLAN
        old_password = self.owner.password
        with TemporaryDirectory() as folder:
            credentials = Path(folder) / 'accounts.txt'
            call_command('setup_staff_accounts', apply=True, credentials_file=credentials, stdout=StringIO())
            self.assertEqual(User.objects.count(), 11)
            self.assertEqual(User.objects.filter(can_manage_accounts=True).count(), 2)
            self.assertTrue(User.objects.get(username='смена').check_password(credentials.read_text(encoding='utf-8').split('Логин: смена\nПароль: ')[1].strip()))
            self.owner.refresh_from_db()
            self.assertEqual(self.owner.password, old_password)
            self.assertEqual(self.owner.auth_version, 0)
            original = credentials.read_text(encoding='utf-8')
            call_command('setup_staff_accounts', apply=True, credentials_file=credentials, stdout=StringIO())
            self.assertEqual(User.objects.count(), len(STAFF_ACCOUNT_PLAN) + 1)
            self.assertEqual(credentials.read_text(encoding='utf-8'), original)

    def test_existing_credentials_file_rolls_back_account_creation(self):
        from tempfile import TemporaryDirectory
        from pathlib import Path
        from io import StringIO
        from django.core.management import call_command
        with TemporaryDirectory() as folder:
            target = Path(folder) / 'accounts.txt'
            target.write_text('keep', encoding='utf-8')
            with self.assertRaises(FileExistsError):
                call_command('setup_staff_accounts', apply=True, credentials_file=target, stdout=StringIO())
            self.assertEqual(User.objects.count(), 1)
            self.assertEqual(target.read_text(encoding='utf-8'), 'keep')
