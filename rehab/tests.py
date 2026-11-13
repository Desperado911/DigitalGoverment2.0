from datetime import date, timedelta
from unittest.mock import patch
from django.contrib.auth import get_user_model
from django.test import TestCase
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APIClient

from people.models import Person, Status, StatusHistory
from rehab.models import (
    Lecture, Resident, ResidentFunction, Task, TaskAcceptanceRecord, TaskStatusHistory, TechNote, Trip,
)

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

    def test_create_resident_without_birth_date(self):
        """Создание резидента без birth_date должно проходить успешно."""
        payload = {
            'full_name': 'Тестов Тест',
            'admission_date': '2026-01-01',
        }
        response = self.client.post(self.url, payload, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertIsNone(response.json()['person']['birth_date'])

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


@patch("rehab.views.timezone.localdate", return_value=date(2026, 11, 3))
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

    def test_dashboard_summary(self, _localdate):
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

    def test_dashboard_summary_includes_function_fields(self, _localdate):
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

    def test_dashboard_summary_multiple_active_functions(self, _localdate):
        """Резидент с несколькими функциями отображает обе."""
        person = Person.objects.create(full_name='Многофункциональный', birth_date='1990-01-01')
        resident = Resident.objects.create(person=person, admission_date='2026-01-01')
        ResidentFunction.objects.create(
            resident=resident,
            name='Шеф Кухни',
            date_received='2026-11-03',
            date_removed='2026-11-24',
        )
        ResidentFunction.objects.create(
            resident=resident,
            name='Цветовод',
            date_received='2026-11-03',
            date_removed='2026-11-17',
        )

        for name, start, end in [
            ('Будущая', '2026-11-04', None),
            ('Завершённая', '2026-10-01', '2026-11-02'),
        ]:
            ResidentFunction.objects.create(
                resident=resident, name=name, date_received=start, date_removed=end,
            )

        response = self.client.get(self.url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        data = response.json()
        self.assertIn('Шеф Кухни', data[0]['function'])
        self.assertIn('Цветовод', data[0]['function'])
        self.assertIn('2026-11-24', data[0]['function_period'])
        self.assertIn('2026-11-17', data[0]['function_period'])

    def test_dashboard_only_shows_latest_holder_and_period(self, _localdate):
        holders = [
            Resident.objects.create(person=Person.objects.create(full_name=name, birth_date='1990-01-01'), admission_date='2026-01-01')
            for name in ('Первый', 'Второй')
        ]
        for resident, start in [(holders[0], '2026-10-01'), (holders[1], '2026-10-20'), (holders[1], '2026-10-27')]:
            ResidentFunction.objects.create(resident=resident, name='Президент', date_received=start)
        rows = {row['id']: row for row in self.client.get(self.url).json()}
        self.assertIsNone(rows[holders[0].id]['function_period'])
        self.assertEqual(rows[holders[1].id]['function'], 'Президент')
        self.assertEqual(rows[holders[1].id]['function_period'], '2026-10-27 — н.в.')

    def test_handover_and_vacating_do_not_restore_old_holder(self, _localdate):
        for name, role, start in [('Первый', 'кварц', '2026-10-20'), ('Второй', 'Кварцовщик', '2026-11-03')]:
            person = Person.objects.create(full_name=name, birth_date='1990-01-01')
            resident = Resident.objects.create(person=person, admission_date='2026-01-01')
            latest = ResidentFunction.objects.create(resident=resident, name=role, date_received=start)
        url = '/api/resident-functions/duties/'
        self.assertEqual([row['id'] for row in self.client.get(url).json()], [latest.id])
        rows = self.client.get(self.url).json()
        self.assertEqual([r['full_name'] for r in rows if r['function']], ['Второй'])
        self.assertEqual(self.client.post(f'/api/resident-functions/{latest.id}/vacate/').status_code, 204)
        self.assertEqual(self.client.get(url).json(), [])
        self.assertFalse(any(r['function'] for r in self.client.get(self.url).json()))
        self.assertEqual(ResidentFunction.objects.count(), 2)

    def test_dashboard_summary_no_function(self, _localdate):
        """Резидент без функции возвращает function=null."""
        person = Person.objects.create(full_name='Без Функции', birth_date='1990-01-01')
        Resident.objects.create(person=person, admission_date='2026-01-01')

        response = self.client.get(self.url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        data = response.json()
        self.assertIsNone(data[0]['function'])
        self.assertIsNone(data[0]['function_period'])

    def test_dashboard_summary_includes_task_date(self, _localdate):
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


class TaskDeleteEndpointTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.staff_user = User.objects.create_user(
            username='staff_test',
            password='Password123!',
            is_staff=True,
            is_superuser=True,
        )
        person = Person.objects.create(full_name='Тестов Резидент', birth_date='1990-01-01')
        resident = Resident.objects.create(person=person, admission_date='2026-01-01')
        self.task = Task.objects.create(resident=resident, title='Задание для удаления')
        self.record = TaskAcceptanceRecord.objects.create(
            task=self.task,
            sphere='Тест',
            comment='Запись принятия',
        )
        self.history = TaskStatusHistory.objects.create(
            task=self.task,
            from_status='issued',
            to_status='in_progress',
        )

    def test_delete_task_success_and_cascade(self):
        """Успешное удаление задания (DELETE /api/tasks/{id}/) и каскадное удаление связанных записей."""
        self.client.force_authenticate(user=self.staff_user)
        response = self.client.delete(f'/api/tasks/{self.task.id}/')
        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)
        self.assertFalse(Task.objects.filter(id=self.task.id).exists())
        self.assertFalse(TaskAcceptanceRecord.objects.filter(id=self.record.id).exists())
        self.assertFalse(TaskStatusHistory.objects.filter(id=self.history.id).exists())

    def test_delete_task_unauthorized(self):
        """Запрос на удаление без аутентификации должен возвращать 401 Unauthorized."""
        response = self.client.delete(f'/api/tasks/{self.task.id}/')
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)
        self.assertTrue(Task.objects.filter(id=self.task.id).exists())



class ResidentArchiveEndpointTests(TestCase):
    """Тесты архивирования резидентов."""

    def setUp(self):
        self.client = APIClient()
        self.staff_user = User.objects.create_user(
            username='staff_archive',
            password='Password123!',
            is_staff=True,
            is_superuser=True,
        )
        self.client.force_authenticate(user=self.staff_user)
        person = Person.objects.create(full_name='Архивный Резидент', birth_date='1990-01-01')
        self.resident = Resident.objects.create(person=person, admission_date='2026-01-01')

    def test_archive_resident(self):
        """POST /api/residents/{id}/archive/ переводит резидента в архив."""
        res = self.client.post(f'/api/residents/{self.resident.id}/archive/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        data = res.json()
        self.assertTrue(data['is_archived'])
        self.assertIsNotNone(data['archived_at'])
        self.resident.refresh_from_db()
        self.assertTrue(self.resident.is_archived)

    def test_unarchive_resident(self):
        """POST /api/residents/{id}/unarchive/ возвращает резидента из архива."""
        from django.utils import timezone as tz
        self.resident.is_archived = True
        self.resident.archived_at = tz.now()
        self.resident.save()
        res = self.client.post(f'/api/residents/{self.resident.id}/unarchive/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        data = res.json()
        self.assertFalse(data['is_archived'])
        self.assertIsNone(data['archived_at'])
        self.resident.refresh_from_db()
        self.assertFalse(self.resident.is_archived)

    def test_archived_not_in_default_list(self):
        """Архивный резидент НЕ попадает в обычный список GET /api/residents/."""
        from django.utils import timezone as tz
        self.resident.is_archived = True
        self.resident.archived_at = tz.now()
        self.resident.save()
        res = self.client.get('/api/residents/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        ids = [r['id'] for r in res.json()]
        self.assertNotIn(self.resident.id, ids)

    def test_archived_in_archived_list(self):
        """Архивный резидент попадает в ?archived=true и не в обычный список."""
        from django.utils import timezone as tz
        self.resident.is_archived = True
        self.resident.archived_at = tz.now()
        self.resident.save()
        person2 = Person.objects.create(full_name='Активный Резидент', birth_date='1990-01-01')
        Resident.objects.create(person=person2, admission_date='2026-01-01')
        archived_res = self.client.get('/api/residents/?archived=true')
        self.assertEqual(archived_res.status_code, status.HTTP_200_OK)
        archived_ids = [r['id'] for r in archived_res.json()]
        self.assertIn(self.resident.id, archived_ids)
        self.assertEqual(len(archived_ids), 1)
        active_res = self.client.get('/api/residents/')
        active_ids = [r['id'] for r in active_res.json()]
        self.assertNotIn(self.resident.id, active_ids)

    def test_archived_excluded_from_dashboard(self):
        """Архивный резидент НЕ попадает в /api/dashboard-summary/."""
        from django.utils import timezone as tz
        self.resident.is_archived = True
        self.resident.archived_at = tz.now()
        self.resident.save()
        res = self.client.get('/api/dashboard-summary/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        ids = [r['id'] for r in res.json()]
        self.assertNotIn(self.resident.id, ids)
        self.assertEqual(len(ids), 0)


class LectureAPITests(TestCase):
    """Тесты API графика лекций (создание, фильтрация по месяцу, изменение, удаление)."""

    def setUp(self):
        self.client = APIClient()
        self.user = User.objects.create_user(
            username='lecturer_staff',
            password='Password123!',
            is_staff=True,
            is_superuser=True,
        )
        self.client.force_authenticate(user=self.user)
        self.url = '/api/lectures/'

    def test_create_lecture(self):
        """POST /api/lectures/ создает новую лекцию."""
        payload = {
            'date': '2026-10-15',
            'lecturer': 'Петров А.Б.',
            'topic': 'Профилактика срыва',
        }
        res = self.client.post(self.url, payload, format='json')
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        data = res.json()
        self.assertEqual(data['date'], '2026-10-15')
        self.assertEqual(data['lecturer'], 'Петров А.Б.')
        self.assertEqual(data['topic'], 'Профилактика срыва')

    def test_list_lectures_month_filter(self):
        """GET /api/lectures/?month=2026-10 фильтрует лекции по месяцу."""
        Lecture.objects.create(date='2026-10-05', lecturer='Петров А.Б.', topic='Тема 1')
        Lecture.objects.create(date='2026-10-20', lecturer='Сидоров В.Г.', topic='Тема 2')
        Lecture.objects.create(date='2026-11-01', lecturer='Иванов И.И.', topic='Тема 3')

        res = self.client.get(f'{self.url}?month=2026-10')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        data = res.json()
        self.assertEqual(len(data), 2)
        dates = [item['date'] for item in data]
        self.assertIn('2026-10-05', dates)
        self.assertIn('2026-10-20', dates)
        self.assertNotIn('2026-11-01', dates)

    def test_update_lecture(self):
        """PATCH /api/lectures/{id}/ обновляет данные лекции."""
        lecture = Lecture.objects.create(date='2026-10-10', lecturer='Лектор 1', topic='Тема 1')
        res = self.client.patch(f'{self.url}{lecture.id}/', {'topic': 'Обновленная тема'}, format='json')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        lecture.refresh_from_db()
        self.assertEqual(lecture.topic, 'Обновленная тема')

    def test_delete_lecture(self):
        """DELETE /api/lectures/{id}/ удаляет лекцию."""
        lecture = Lecture.objects.create(date='2026-10-10', lecturer='Лектор 1', topic='Тема 1')
        res = self.client.delete(f'{self.url}{lecture.id}/')
        self.assertEqual(res.status_code, status.HTTP_204_NO_CONTENT)
        self.assertFalse(Lecture.objects.filter(id=lecture.id).exists())


class TripAPITests(TestCase):
    """Тесты API графика выездов (создание, фильтрация по месяцу, изменение, удаление)."""

    def setUp(self):
        self.client = APIClient()
        self.user = User.objects.create_user(
            username='trip_staff',
            password='Password123!',
            is_staff=True,
            is_superuser=True,
        )
        self.client.force_authenticate(user=self.user)
        self.url = '/api/trips/'

    def test_create_trip(self):
        """POST /api/trips/ создает новый выезд."""
        payload = {
            'date': '2026-10-12',
            'destination': 'Медосвидетельствование',
            'participants': 'Иванов И., Сергеев П.',
            'note': 'Выезд в 09:00',
        }
        res = self.client.post(self.url, payload, format='json')
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        data = res.json()
        self.assertEqual(data['date'], '2026-10-12')
        self.assertEqual(data['destination'], 'Медосвидетельствование')
        self.assertEqual(data['participants'], 'Иванов И., Сергеев П.')
        self.assertEqual(data['note'], 'Выезд в 09:00')

    def test_list_trips_month_filter(self):
        """GET /api/trips/?month=2026-10 фильтрует выезды по месяцу."""
        Trip.objects.create(date='2026-10-02', destination='Больница', participants='Петров')
        Trip.objects.create(date='2026-10-25', destination='Суд', participants='Сидоров')
        Trip.objects.create(date='2026-11-05', destination='Паспортный стол', participants='Смирнов')

        res = self.client.get(f'{self.url}?month=2026-10')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        data = res.json()
        self.assertEqual(len(data), 2)
        dates = [item['date'] for item in data]
        self.assertIn('2026-10-02', dates)
        self.assertIn('2026-10-25', dates)
        self.assertNotIn('2026-11-05', dates)

    def test_update_trip(self):
        """PATCH /api/trips/{id}/ обновляет данные выезда."""
        trip = Trip.objects.create(date='2026-10-10', destination='Место A', participants='Кто-то')
        res = self.client.patch(f'{self.url}{trip.id}/', {'destination': 'Место Б'}, format='json')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        trip.refresh_from_db()
        self.assertEqual(trip.destination, 'Место Б')

    def test_delete_trip(self):
        """DELETE /api/trips/{id}/ удаляет выезд."""
        trip = Trip.objects.create(date='2026-10-10', destination='Место A', participants='Кто-то')
        res = self.client.delete(f'{self.url}{trip.id}/')
        self.assertEqual(res.status_code, status.HTTP_204_NO_CONTENT)
        self.assertFalse(Trip.objects.filter(id=trip.id).exists())


