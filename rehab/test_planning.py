from datetime import date
from io import StringIO
from django.contrib.auth import get_user_model
from django.core.management import call_command
from django.test import TestCase
from rest_framework.test import APIClient
from people.models import Person
from rehab.models import Resident, WeeklyDynamics, ShiftMember, DutyDay, DutyException
from rehab.planning import default_shift


class PlanningTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        user = get_user_model().objects.create_user(username='planning_admin', is_superuser=True)
        self.client.force_authenticate(user)
        self.resident = Resident.objects.create(person=Person.objects.create(full_name='Тестовый резидент'))

    def test_cycle_matches_every_day_in_reference(self):
        expected = [2, 1, 1, 3, 3, 2, 2, 1, 1, 3, 3, 2, 2, 1, 1, 3, 3, 2, 2, 1, 1, 3, 3, 2, 2, 1, 1, 3, 3, 2]
        self.assertEqual([default_shift(date(2026, 11, day)) for day in range(1, 31)], expected)
        self.assertEqual(default_shift(date(2026, 12, 1)), 2)
        self.assertEqual(default_shift(date(2026, 12, 2)), 1)
        self.assertEqual(default_shift(date(2027, 1, 1)), 1)

    def test_weekly_crud_and_duplicate_week(self):
        payload = {'resident': self.resident.pk, 'week_start': '2026-11-09', 'condition': 'Активен', 'call_report': 'Спокойно, контакт хороший', 'note': 'Поддержка семьи'}
        result = self.client.post('/api/weekly-dynamics/', payload, format='json')
        self.assertEqual(result.status_code, 201, result.data)
        self.assertEqual(result.data['week_end'], '2026-11-15')
        self.assertEqual(self.client.post('/api/weekly-dynamics/', payload, format='json').status_code, 400)
        url = f"/api/weekly-dynamics/{result.data['id']}/"
        changed = self.client.patch(url, {'note': 'Мотивация сохраняется'}, format='json')
        self.assertEqual(changed.status_code, 200, changed.data)
        self.assertEqual(changed.data['condition'], 'Активен')
        self.assertEqual(self.client.delete(url).status_code, 204)
        self.assertFalse(WeeklyDynamics.objects.exists())

    def test_week_must_start_monday(self):
        result = self.client.post('/api/weekly-dynamics/', {'resident': self.resident.pk, 'week_start': '2026-11-13'}, format='json')
        self.assertEqual(result.status_code, 400)

    def test_week_filters_include_intersection_and_isolate_resident(self):
        WeeklyDynamics.objects.create(resident=self.resident, week_start=date(2026, 11, 9))
        other = Resident.objects.create(person=Person.objects.create(full_name='Другой'))
        WeeklyDynamics.objects.create(resident=other, week_start=date(2026, 11, 9))
        result = self.client.get('/api/weekly-dynamics/', {'resident': self.resident.pk, 'start': '2026-11-12', 'end': '2026-11-13'})
        self.assertEqual(result.status_code, 200)
        self.assertEqual(len(result.data), 1)
        self.assertEqual(result.data[0]['resident'], self.resident.pk)

    def test_month_length_and_invalid_queries(self):
        self.assertEqual(len(self.client.get('/api/shift-schedule/?month=2028-02').data['days']), 29)
        self.assertEqual(len(self.client.get('/api/shift-schedule/?month=2027-02').data['days']), 28)
        self.assertEqual(len(self.client.get('/api/shift-schedule/?month=2026-12').data['days']), 31)
        for value in ['2026-13', '0000-01', 'abc', '9999-12']:
            self.assertEqual(self.client.get('/api/shift-schedule/', {'month': value}).status_code, 400)
        self.assertEqual(self.client.get('/api/weekly-dynamics/?resident=abc').status_code, 400)
        self.assertEqual(self.client.get('/api/weekly-dynamics/?start=bad').status_code, 400)

    def test_saving_month_keeps_overrides_and_is_idempotent(self):
        self.client.put('/api/shift-duty/', {'date': '2026-11-14', 'shift': 3}, format='json')
        self.client.put('/api/shift-duty/', {'date': '2026-11-15', 'shift': None}, format='json')
        for _ in range(2):
            result = self.client.post('/api/shift-schedule/', {'month': '2026-11'}, format='json')
            self.assertEqual(result.status_code, 200, result.data)
        self.assertEqual(DutyDay.objects.count(), 30)
        self.assertEqual(DutyDay.objects.get(date='2026-11-14').shift, 3)
        self.assertIsNone(DutyDay.objects.get(date='2026-11-15').shift)
        self.assertEqual(DutyDay.objects.get(date='2026-11-13').shift, 2)

    def member(self):
        return ShiftMember.objects.create(full_name='Старое имя', role='волонтер', shift=1, start_date=date(2026, 10, 1))

    def test_member_revision_preserves_previous_month_and_moves_future_exception(self):
        member = self.member()
        DutyException.objects.create(member=member, date=date(2026, 11, 20), on_duty=True)
        result = self.client.post(f'/api/shift-members/{member.pk}/revise/', {
            'effective_date': '2026-11-13', 'full_name': 'Новое имя', 'role': 'интерн', 'shift': 2,
        }, format='json')
        self.assertEqual(result.status_code, 200, result.data)
        member.refresh_from_db()
        self.assertEqual(member.full_name, 'Старое имя')
        self.assertEqual(member.end_date, date(2026, 11, 12))
        self.assertEqual(DutyException.objects.get().member_id, result.data['id'])
        october = self.client.get('/api/shift-schedule/?month=2026-10').data
        self.assertEqual([row['full_name'] for row in october['members']], ['Старое имя'])
        december = self.client.get('/api/shift-schedule/?month=2026-12').data
        self.assertIn('Новое имя', [row['full_name'] for row in december['members']])
        self.assertNotIn('Старое имя', [row['full_name'] for row in december['members']])

    def test_departure_keeps_history_and_removes_future_exceptions(self):
        member = self.member()
        DutyException.objects.create(member=member, date=date(2026, 11, 20), on_duty=True)
        result = self.client.post(f'/api/shift-members/{member.pk}/leave/', {'effective_date': '2026-11-13'}, format='json')
        self.assertEqual(result.status_code, 200, result.data)
        member.refresh_from_db()
        self.assertEqual(member.end_date, date(2026, 11, 12))
        self.assertFalse(DutyException.objects.exists())
        self.assertTrue(ShiftMember.objects.filter(pk=member.pk).exists())

    def test_individual_exception_and_reset(self):
        member = self.member()
        payload = {'date': '2026-11-14', 'member': member.pk, 'on_duty': False}
        self.assertEqual(self.client.put('/api/shift-exception/', payload, format='json').status_code, 200)
        self.assertFalse(DutyException.objects.get().on_duty)
        self.assertEqual(default_shift(date(2026, 11, 14)), 1)
        payload['on_duty'] = None
        self.assertEqual(self.client.put('/api/shift-exception/', payload, format='json').status_code, 200)
        self.assertFalse(DutyException.objects.exists())
        payload['date'] = '2026-09-30'
        self.assertEqual(self.client.put('/api/shift-exception/', payload, format='json').status_code, 400)

    def test_api_access_requires_staff_level(self):
        paths = ['/api/weekly-dynamics/', '/api/shift-members/', '/api/shift-schedule/?month=2026-11']
        self.client.force_authenticate(None)
        for path in paths:
            self.assertIn(self.client.get(path).status_code, [401, 403])
        user = get_user_model().objects.create_user(username='no_staff')
        self.client.force_authenticate(user)
        for path in paths:
            self.assertEqual(self.client.get(path).status_code, 403)
        self.assertEqual(self.client.put('/api/shift-duty/', {'date': '2026-11-13', 'shift': 1}, format='json').status_code, 403)

    def test_departure_cancels_planned_future_transfer(self):
        member = self.member()
        revision = self.client.post(f'/api/shift-members/{member.pk}/revise/', {
            'effective_date': '2026-11-20', 'full_name': member.full_name, 'role': 'интерн', 'shift': 3,
        }, format='json')
        self.assertEqual(revision.status_code, 200, revision.data)
        future = ShiftMember.objects.get(pk=revision.data['id'])
        self.assertEqual(future.member_key, member.member_key)
        DutyException.objects.create(member=future, date=date(2026, 11, 22), on_duty=True)
        response = self.client.post(f'/api/shift-members/{member.pk}/leave/', {'effective_date': '2026-11-13'}, format='json')
        self.assertEqual(response.status_code, 200, response.data)
        future.refresh_from_db()
        self.assertLess(future.end_date, future.start_date)
        self.assertFalse(DutyException.objects.filter(member=future).exists())
        december = self.client.get('/api/shift-schedule/?month=2026-12').data
        self.assertNotIn(member.full_name, [row['full_name'] for row in december['members']])
        self.assertEqual(len(set(ShiftMember.objects.exclude(member_key=member.member_key).values_list('member_key', flat=True))), 18)

    def test_month_has_one_row_after_edit_or_transfer_and_preserves_day_owners(self):
        member = self.member()
        DutyException.objects.create(member=member, date=date(2026, 11, 10), on_duty=False)
        DutyException.objects.create(member=member, date=date(2026, 11, 20), on_duty=True)
        revised = self.client.post(f'/api/shift-members/{member.pk}/revise/', {
            'effective_date': '2026-11-16', 'full_name': member.full_name,
            'role': 'консультант', 'shift': 3, 'is_lead': True,
        }, format='json')
        self.assertEqual(revised.status_code, 200, revised.data)
        data = self.client.get('/api/shift-schedule/?month=2026-11').data
        rows = [row for row in data['rows'] if row['member_key'] == str(member.member_key)]
        self.assertEqual(len(rows), 1)
        self.assertEqual(rows[0]['role'], 'консультант')
        self.assertEqual(rows[0]['shift'], 3)
        self.assertEqual([period['shift'] for period in rows[0]['periods']], [1, 3])
        self.assertEqual(data['rows'].index(rows[0]), next(index for index, row in enumerate(data['rows']) if row['shift'] == 3))
        self.assertEqual(DutyException.objects.get(date='2026-11-10').member_id, member.pk)
        self.assertEqual(DutyException.objects.get(date='2026-11-20').member_id, revised.data['id'])

    def test_duplicate_name_requires_explicit_different_person_confirmation(self):
        member = self.member()
        payload = {'full_name': '  СТАРОЕ   имя  ', 'role': 'волонтер', 'shift': 2, 'start_date': '2026-11-16'}
        response = self.client.post('/api/shift-members/', payload, format='json')
        self.assertEqual(response.status_code, 400, response.data)
        self.assertIn('восстановите', str(response.data))
        payload['allow_same_name'] = True
        response = self.client.post('/api/shift-members/', payload, format='json')
        self.assertEqual(response.status_code, 201, response.data)
        self.assertNotEqual(response.data['member_key'], str(member.member_key))

    def test_restore_uses_existing_identity_and_keeps_gap_and_history(self):
        member = self.member()
        self.client.post(f'/api/shift-members/{member.pk}/leave/', {'effective_date': '2026-11-10'}, format='json')
        payload = {'effective_date': '2026-11-16', 'full_name': member.full_name, 'role': 'волонтер', 'shift': 2}
        restored = self.client.post(f'/api/shift-members/{member.pk}/restore/', payload, format='json')
        self.assertEqual(restored.status_code, 200, restored.data)
        self.assertEqual(restored.data['member_key'], str(member.member_key))
        data = self.client.get('/api/shift-schedule/?month=2026-11').data
        rows = [row for row in data['rows'] if row['member_key'] == str(member.member_key)]
        self.assertEqual(len(rows), 1)
        self.assertEqual(rows[0]['periods'][0]['end_date'], '2026-11-09')
        self.assertEqual(rows[0]['periods'][1]['start_date'], '2026-11-16')
        self.assertEqual(self.client.post(f'/api/shift-members/{member.pk}/restore/', payload, format='json').status_code, 400)

    def test_roster_repair_is_explicit_idempotent_and_preserves_exceptions(self):
        old = ShiftMember.objects.get(full_name='Валера')
        old.end_date = date(2026, 11, 15)
        old.save()
        new = ShiftMember.objects.create(full_name='Валера', role='консультант', shift=3, start_date=date(2026, 11, 16))
        DutyException.objects.create(member=old, date=date(2026, 11, 10), on_duty=False)
        DutyException.objects.create(member=old, date=date(2026, 11, 20), on_duty=True)
        DutyException.objects.create(member=new, date=date(2026, 11, 20), on_duty=False)
        call_command('repair_shift_roster', stdout=StringIO())
        self.assertEqual(ShiftMember.objects.filter(full_name='Валера').values('member_key').distinct().count(), 2)
        call_command('repair_shift_roster', apply=True, stdout=StringIO())
        count = ShiftMember.objects.count()
        call_command('repair_shift_roster', apply=True, stdout=StringIO())
        self.assertEqual(ShiftMember.objects.count(), count)
        new.refresh_from_db()
        self.assertEqual(new.member_key, old.member_key)
        self.assertTrue(new.is_lead)
        self.assertEqual(DutyException.objects.get(date='2026-11-10').member_id, old.pk)
        self.assertFalse(DutyException.objects.get(date='2026-11-20').on_duty)
        self.assertEqual(DutyException.objects.get(date='2026-11-20').member_id, new.pk)
        data = self.client.get('/api/shift-schedule/?month=2026-11').data
        self.assertEqual(len([row for row in data['rows'] if row['full_name'] == 'Валера']), 1)
        self.assertEqual(next(row for row in data['rows'] if row['full_name'] == 'Жармухан')['role'], 'волонтер')
        departed = next(row for row in data['rows'] if row['full_name'] == 'Жандос')
        self.assertEqual(departed['end_date'], '2026-11-15')
        december = self.client.get('/api/shift-schedule/?month=2026-12').data
        self.assertNotIn('Жандос', [row['full_name'] for row in december['rows']])
