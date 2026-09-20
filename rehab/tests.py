from datetime import date, timedelta
from django.contrib.auth import get_user_model
from django.test import TestCase
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APIClient

from people.models import Person, Status, StatusHistory
from rehab.models import Resident, ResidentFunction, Task, TechNote

User = get_user_model()


class ResidentCreateEndpointTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.staff_user = User.objects.create_user(
            username='staff_test',
            password='Password123!',
            is_staff=True,
            is_superuser=True,
        )
        self.curator_user = User.objects.create_user(
            username='curator_test',
            password='Password123!',
            is_staff=True,
            is_superuser=True,
        )
        self.client.force_authenticate(user=self.staff_user)
        self.url = '/api/residents/'

    def test_create_resident_minimal(self):
        """Создание резидента с обязательными полями full_name, birth_date, admission_date."""
        payload = {
            'full_name': '  Иванов Иван Иванович  ',
            'birth_date': '1990-01-01',
            'admission_date': '2026-01-01',
        }
        response = self.client.post(self.url, payload, format='json')

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)

        # Проверяем структуру ответа
        data = response.json()
        self.assertIn('id', data)
        self.assertIn('person', data)
        self.assertIsInstance(data['person'], dict)
        self.assertEqual(data['person']['full_name'], 'Иванов Иван Иванович')
        self.assertEqual(data['person']['birth_date'], '1990-01-01')
        self.assertEqual(data['person']['current_status'], Status.RESIDENT)
        self.assertEqual(data['full_name'], 'Иванов Иван Иванович')
        self.assertEqual(data['admission_date'], '2026-01-01')
        self.assertEqual(data['current_status'], Status.RESIDENT)

        # Проверяем записи в БД
        resident = Resident.objects.get(id=data['id'])
        self.assertEqual(resident.person.full_name, 'Иванов Иван Иванович')
        self.assertEqual(resident.person.current_status, Status.RESIDENT)

        # Проверяем создание StatusHistory
        history = StatusHistory.objects.filter(person=resident.person)
        self.assertEqual(history.count(), 1)
        self.assertEqual(history.first().status, Status.RESIDENT)
        self.assertEqual(history.first().assigned_by, self.staff_user)

    def test_create_resident_full_fields(self):
        """Создание резидента со всеми возможными полями (включая iin и id_number)."""
        payload = {
            'full_name': 'Сидоров Петр Алексеевич',
            'phone': '+79998887766',
            'iin': '123456789012',
            'id_number': 'ID987654321',
            'birth_date': '1995-05-15',
            'admission_date': '2026-09-01',
            'notes': 'Первичный осмотр пройден.',
        }
        response = self.client.post(self.url, payload, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)

        data = response.json()
        self.assertEqual(data['person']['full_name'], 'Сидоров Петр Алексеевич')
        self.assertEqual(data['person']['phone'], '+79998887766')
        self.assertEqual(data['person']['iin'], '123456789012')
        self.assertEqual(data['person']['id_number'], 'ID987654321')
        self.assertEqual(data['person']['birth_date'], '1995-05-15')
        self.assertEqual(data['admission_date'], '2026-09-01')
        self.assertEqual(data['notes'], 'Первичный осмотр пройден.')

        # Проверка в БД
        resident = Resident.objects.get(id=data['id'])
        self.assertEqual(resident.person.phone, '+79998887766')
        self.assertEqual(resident.person.iin, '123456789012')
        self.assertEqual(resident.person.id_number, 'ID987654321')
        self.assertEqual(resident.notes, 'Первичный осмотр пройден.')
        self.assertEqual(resident.admission_date, date(2026, 9, 1))

    def test_create_resident_missing_full_name(self):
        """Валидация: попытка создать резидента без full_name возвращает 400 Bad Request."""
        payload = {
            'phone': '+79000000000',
            'birth_date': '1990-01-01',
            'admission_date': '2026-01-01',
        }
        response = self.client.post(self.url, payload, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('full_name', response.json())

    def test_create_resident_missing_birth_date(self):
        """Валидация: попытка создать резидента без birth_date возвращает 400 Bad Request."""
        payload = {
            'full_name': 'Тестов Тест',
            'admission_date': '2026-01-01',
        }
        response = self.client.post(self.url, payload, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('birth_date', response.json())

    def test_create_resident_missing_admission_date(self):
        """Валидация: попытка создать резидента без admission_date возвращает 400 Bad Request."""
        payload = {
            'full_name': 'Тестов Тест',
            'birth_date': '1990-01-01',
        }
        response = self.client.post(self.url, payload, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('admission_date', response.json())

    def test_update_resident(self):
        """Обновление полей резидента через PATCH /api/residents/{id}/."""
        initial_payload = {
            'full_name': 'Исходное Имя',
            'birth_date': '1990-01-01',
            'admission_date': '2026-01-01',
        }
        res = self.client.post(self.url, initial_payload, format='json')
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        resident_id = res.json()['id']

        update_payload = {
            'full_name': 'Новое Имя',
            'birth_date': '1992-02-02',
            'admission_date': '2026-02-02',
            'phone': '+77001112233',
            'iin': '000000000000',
            'id_number': 'ID000',
            'notes': 'Обновлённая заметка',
        }
        patch_res = self.client.patch(f'{self.url}{resident_id}/', update_payload, format='json')
        self.assertEqual(patch_res.status_code, status.HTTP_200_OK)

        data = patch_res.json()
        self.assertEqual(data['full_name'], 'Новое Имя')
        self.assertEqual(data['person']['full_name'], 'Новое Имя')
        self.assertEqual(data['person']['phone'], '+77001112233')
        self.assertEqual(data['person']['iin'], '000000000000')
        self.assertEqual(data['person']['id_number'], 'ID000')
        self.assertEqual(data['person']['birth_date'], '1992-02-02')
        self.assertEqual(data['admission_date'], '2026-02-02')
        self.assertEqual(data['notes'], 'Обновлённая заметка')

        resident = Resident.objects.get(id=resident_id)
        self.assertEqual(resident.person.full_name, 'Новое Имя')
        self.assertEqual(resident.person.phone, '+77001112233')
        self.assertEqual(resident.person.iin, '000000000000')
        self.assertEqual(resident.person.id_number, 'ID000')
        self.assertEqual(resident.notes, 'Обновлённая заметка')

    def test_patch_notes_only(self):
        """PATCH с только notes (без birth_date/admission_date) должен проходить."""
        create_res = self.client.post(self.url, {
            'full_name': 'Тестов Тест',
            'birth_date': '1990-01-01',
            'admission_date': '2026-01-01',
        }, format='json')
        self.assertEqual(create_res.status_code, status.HTTP_201_CREATED)
        resident_id = create_res.json()['id']

        patch_res = self.client.patch(
            f'{self.url}{resident_id}/',
            {'notes': 'Примечание только'},
            format='json',
        )
        self.assertEqual(patch_res.status_code, status.HTTP_200_OK)
        self.assertEqual(patch_res.json()['notes'], 'Примечание только')


class ResidentFunctionEndpointTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.staff_user = User.objects.create_user(
            username='staff_func',
            password='Password123!',
            is_staff=True,
            is_superuser=True,
        )
        self.client.force_authenticate(user=self.staff_user)

        person = Person.objects.create(full_name='Функциональный Резидент', birth_date='1990-01-01')
        self.resident = Resident.objects.create(person=person, admission_date='2026-01-01')
        self.url = '/api/resident-functions/'

    def test_create_function(self):
        """POST /api/resident-functions/ создаёт функцию для резидента."""
        payload = {
            'resident': self.resident.id,
            'name': 'Старший по кухне',
            'date_received': '2026-09-01',
            'comment': 'Ответственен за завтраки',
        }
        res = self.client.post(self.url, payload, format='json')
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        data = res.json()
        self.assertEqual(data['name'], 'Старший по кухне')
        self.assertEqual(data['resident'], self.resident.id)
        self.assertIsNone(data['date_removed'])
        self.assertEqual(data['comment'], 'Ответственен за завтраки')

    def test_list_functions_filter_by_resident(self):
        """GET /api/resident-functions/?resident={id} возвращает только функции этого резидента."""
        ResidentFunction.objects.create(resident=self.resident, name='Функция А', date_received='2026-01-01')
        person2 = Person.objects.create(full_name='Другой Резидент', birth_date='1991-01-01')
        resident2 = Resident.objects.create(person=person2, admission_date='2026-01-01')
        ResidentFunction.objects.create(resident=resident2, name='Функция Б', date_received='2026-01-01')

        res = self.client.get(f'{self.url}?resident={self.resident.id}')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        data = res.json()
        self.assertEqual(len(data), 1)
        self.assertEqual(data[0]['name'], 'Функция А')

    def test_patch_date_removed(self):
        """PATCH /api/resident-functions/{id}/ устанавливает дату снятия функции."""
        func = ResidentFunction.objects.create(
            resident=self.resident, name='Дежурный', date_received='2026-09-01',
        )
        today = timezone.localdate().isoformat()
        res = self.client.patch(f'{self.url}{func.id}/', {'date_removed': today}, format='json')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.json()['date_removed'], today)

        func.refresh_from_db()
        self.assertEqual(func.date_removed.isoformat(), today)

    def test_delete_function(self):
        """DELETE /api/resident-functions/{id}/ удаляет функцию."""
        func = ResidentFunction.objects.create(
            resident=self.resident, name='Удаляемая', date_received='2026-09-01',
        )
        res = self.client.delete(f'{self.url}{func.id}/')
        self.assertEqual(res.status_code, status.HTTP_204_NO_CONTENT)
        self.assertFalse(ResidentFunction.objects.filter(id=func.id).exists())


class TechNoteEndpointTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.staff_user = User.objects.create_user(
            username='staff_test',
            password='Password123!',
            is_staff=True,
            is_superuser=True,
        )
        self.client.force_authenticate(user=self.staff_user)
        self.url = '/api/tech-notes/'

    def test_create_and_list_tech_notes(self):
        payload = {
            'date': '2026-09-19',
            'text': 'Проведена вечерняя сдача смены.',
        }
        create_res = self.client.post(self.url, payload, format='json')
        self.assertEqual(create_res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(create_res.json()['text'], 'Проведена вечерняя сдача смены.')

        list_res = self.client.get(self.url)
        self.assertEqual(list_res.status_code, status.HTTP_200_OK)
        self.assertEqual(len(list_res.json()), 1)
        self.assertEqual(list_res.json()[0]['created_by_name'], self.staff_user.get_full_name())

    def test_original_date_set_on_create(self):
        """При создании TechNote original_date автоматически равен date."""
        res = self.client.post(self.url, {'date': '2026-09-10', 'text': 'Test'}, format='json')
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        data = res.json()
        self.assertEqual(data['original_date'], '2026-09-10')
        self.assertFalse(data['is_done'])

    def test_patch_is_done_true(self):
        """PATCH /api/tech-notes/{id}/ с is_done=True помечает запись как выполненную."""
        note = TechNote.objects.create(date=timezone.localdate(), text='Завтра проверить')
        res = self.client.patch(f'{self.url}{note.id}/', {'is_done': True}, format='json')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertTrue(res.json()['is_done'])
        note.refresh_from_db()
        self.assertTrue(note.is_done)

    def test_past_undone_note_appears_in_list(self):
        """Незавершённые записи прошлых дат появляются в списке (carryover)."""
        yesterday = (timezone.localdate() - timedelta(days=1)).isoformat()
        TechNote.objects.create(date=yesterday, text='Перенос с прошлого дня', is_done=False)

        res = self.client.get(self.url)
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        texts = [n['text'] for n in res.json()]
        self.assertIn('Перенос с прошлого дня', texts)

    def test_past_done_note_hidden_from_list(self):
        """Завершённые записи прошлых дат не появляются в списке."""
        yesterday = (timezone.localdate() - timedelta(days=1)).isoformat()
        TechNote.objects.create(date=yesterday, text='Уже выполнено', is_done=True)

        res = self.client.get(self.url)
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        texts = [n['text'] for n in res.json()]
        self.assertNotIn('Уже выполнено', texts)

    def test_today_done_note_visible_in_list(self):
        """Завершённые записи сегодняшнего дня остаются видимыми."""
        today = timezone.localdate().isoformat()
        TechNote.objects.create(date=today, text='Сегодня выполнено', is_done=True)

        res = self.client.get(self.url)
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        texts = [n['text'] for n in res.json()]
        self.assertIn('Сегодня выполнено', texts)

    def test_delete_tech_note(self):
        """DELETE /api/tech-notes/{id}/ удаляет запись."""
        note = TechNote.objects.create(date=timezone.localdate(), text='На удаление')
        res = self.client.delete(f'{self.url}{note.id}/')
        self.assertEqual(res.status_code, status.HTTP_204_NO_CONTENT)
        self.assertFalse(TechNote.objects.filter(id=note.id).exists())


class DashboardSummaryEndpointTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.staff_user = User.objects.create_user(
            username='staff_test',
            password='Password123!',
            is_staff=True,
            is_superuser=True,
        )
        self.client.force_authenticate(user=self.staff_user)
        self.url = '/api/dashboard-summary/'

    def test_dashboard_summary(self):
        person = Person.objects.create(full_name='Тестов Резидент', birth_date='1990-01-01')
        resident = Resident.objects.create(person=person, admission_date='2026-01-01', notes='Первичный ввод')
        Task.objects.create(resident=resident, title='Первое задание', issue_date='2026-09-10')

        response = self.client.get(self.url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        data = response.json()
        self.assertIsInstance(data, list)
        self.assertEqual(len(data), 1)
        self.assertEqual(data[0]['full_name'], 'Тестов Резидент')
        self.assertEqual(data[0]['latest_task_title'], 'Первое задание')
        self.assertEqual(data[0]['notes'], 'Первичный ввод')

    def test_dashboard_summary_includes_function_fields(self):
        """Сводка включает поля function и function_period."""
        person = Person.objects.create(full_name='С Функцией', birth_date='1990-01-01')
        resident = Resident.objects.create(person=person, admission_date='2026-01-01')
        ResidentFunction.objects.create(
            resident=resident,
            name='Дежурный по столовой',
            date_received='2026-09-01',
        )

        response = self.client.get(self.url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        data = response.json()
        self.assertEqual(len(data), 1)
        self.assertEqual(data[0]['function'], 'Дежурный по столовой')
        self.assertIsNotNone(data[0]['function_period'])
        self.assertIn('2026-09-01', data[0]['function_period'])
        self.assertIn('н.в.', data[0]['function_period'])

    def test_dashboard_summary_no_function(self):
        """Резидент без функции возвращает function=null."""
        person = Person.objects.create(full_name='Без Функции', birth_date='1990-01-01')
        Resident.objects.create(person=person, admission_date='2026-01-01')

        response = self.client.get(self.url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        data = response.json()
        self.assertIsNone(data[0]['function'])
        self.assertIsNone(data[0]['function_period'])

    def test_dashboard_summary_includes_task_date(self):
        """Сводка содержит latest_task_date и admission_date."""
        person = Person.objects.create(full_name='Дата Тест', birth_date='1990-01-01')
        resident = Resident.objects.create(person=person, admission_date='2026-05-15')
        Task.objects.create(resident=resident, title='Задача', issue_date='2026-09-10')

        response = self.client.get(self.url)
        data = response.json()
        self.assertEqual(data[0]['admission_date'], '2026-05-15')
        self.assertEqual(data[0]['latest_task_date'], '2026-09-10')


class TaskAcceptanceRecordEndpointTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.staff_user = User.objects.create_user(
            username='staff_test',
            password='Password123!',
            is_staff=True,
            is_superuser=True,
        )
        self.client.force_authenticate(user=self.staff_user)

        person = Person.objects.create(full_name='Тестов Резидент', birth_date='1990-01-01')
        resident = Resident.objects.create(person=person, admission_date='2026-01-01')
        self.task = Task.objects.create(resident=resident, title='Задание по математике')
        self.url = '/api/task-acceptance-records/'

    def test_create_and_list_acceptance_record(self):
        payload = {
            'task': self.task.id,
            'sphere': 'Математика',
            'example_numbers': '1-10',
            'accepted_by': 'Иванов И.И.',
            'accepted_date': '2026-09-20',
            'status': 'accepted',
            'comment': 'Все примеры решены верно',
        }
        res = self.client.post(self.url, payload, format='json')
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        data = res.json()
        self.assertEqual(data['sphere'], 'Математика')
        self.assertEqual(data['status'], 'accepted')
        self.assertEqual(data['status_display'], 'Принято')

        list_res = self.client.get(f'{self.url}?task={self.task.id}')
        self.assertEqual(list_res.status_code, status.HTTP_200_OK)
        records = list_res.json()
        self.assertEqual(len(records), 1)
        self.assertEqual(records[0]['sphere'], 'Математика')
