from datetime import date

from django.contrib.auth import get_user_model
from django.test import TestCase
from rest_framework.test import APIClient

from people.models import Person
from rehab.models import Resident, Task, TaskAcceptanceRecord


class TaskPrintTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.user = get_user_model().objects.create_user(username='print_admin', is_superuser=True)
        self.client.force_authenticate(self.user)
        self.resident = Resident.objects.create(person=Person.objects.create(full_name='Резидент для печати'))
        self.url = f'/api/tasks/print-sheet/?resident={self.resident.pk}'

    def test_print_includes_closed_tasks_actual_dates_notes_and_no_planned_date(self):
        issued = Task.objects.create(resident=self.resident, title='В работе', issue_date=date(2026, 11, 20))
        closed = Task.objects.create(
            resident=self.resident, title='Сданное задание', status='closed',
            issue_date=date(2026, 11, 1), due_date=date(2026, 11, 8),
        )
        record = TaskAcceptanceRecord.objects.create(
            task=closed, accepted_date=date(2026, 11, 12), status='accepted',
            sphere='Семья', example_numbers='1–4', accepted_by='Консультант', comment='Хорошо разобрал примеры',
        )
        response = self.client.get(self.url)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['resident_name'], self.resident.person.full_name)
        self.assertEqual([row['id'] for row in response.data['tasks']], [closed.pk, issued.pk])
        first = response.data['tasks'][0]
        self.assertNotIn('due_date', first)
        self.assertEqual(first['records'][0]['id'], record.pk)
        self.assertEqual(first['records'][0]['accepted_date'], '2026-11-12')
        self.assertEqual(first['records'][0]['comment'], record.comment)
        self.assertEqual(response.data['tasks'][1]['records'], [])

    def test_print_isolates_resident_and_preserves_partial_submissions(self):
        task = Task.objects.create(resident=self.resident, title='Частичная сдача')
        for day in (12, 16):
            TaskAcceptanceRecord.objects.create(task=task, accepted_date=date(2026, 11, day), comment=f'Часть {day}')
        other = Resident.objects.create(person=Person.objects.create(full_name='Другой резидент'))
        other_task = Task.objects.create(resident=other, title='Не должно попасть в печать')
        TaskAcceptanceRecord.objects.create(task=other_task, comment='Чужая запись')
        response = self.client.get(self.url)
        self.assertEqual(len(response.data['tasks']), 1)
        self.assertEqual(len(response.data['tasks'][0]['records']), 2)
        self.assertNotIn('Чужая запись', str(response.data))

    def test_empty_missing_or_invalid_resident(self):
        self.assertEqual(self.client.get(self.url).data['tasks'], [])
        self.assertEqual(self.client.get('/api/tasks/print-sheet/').status_code, 400)
        self.assertEqual(self.client.get('/api/tasks/print-sheet/?resident=abc').status_code, 400)
        self.assertEqual(self.client.get('/api/tasks/print-sheet/?resident=999999').status_code, 404)

    def test_print_requires_staff_access(self):
        self.client.force_authenticate(None)
        self.assertIn(self.client.get(self.url).status_code, (401, 403))
        user = get_user_model().objects.create_user(username='print_no_staff')
        self.client.force_authenticate(user)
        self.assertEqual(self.client.get(self.url).status_code, 403)
