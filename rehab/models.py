from django.conf import settings
from django.core.exceptions import ValidationError
from django.db import models
from django.utils import timezone

from people.models import Person


class Resident(models.Model):
    """
    Данные, специфичные именно для периода пребывания человека резидентом.
    Сам человек и его статусы — в people.Person / people.StatusHistory,
    здесь — только то, что не имеет смысла для волонтёра/консультанта.

    OneToOne с Person: если резидент "вырастет" в волонтёра, эта запись
    никуда не девается — просто у Person.current_status станет 'volunteer',
    а история пребывания резидентом останется здесь для тех, кому положено.
    """
    person = models.OneToOneField(
        Person, on_delete=models.CASCADE, related_name='resident_profile',
        verbose_name='Человек',
    )
    admission_date = models.DateField('Дата поступления', default=timezone.now)
    curator = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True,
        related_name='curated_residents', verbose_name='Основной куратор',
    )
    notes = models.TextField('Заметки', blank=True)

    class Meta:
        verbose_name = 'Резидент'
        verbose_name_plural = 'Резиденты'

    def __str__(self):
        return self.person.full_name


class Task(models.Model):
    class TaskStatus(models.TextChoices):
        ISSUED = 'issued', 'Выдано'
        IN_PROGRESS = 'in_progress', 'В работе'
        SUBMITTED = 'submitted', 'Сдано на проверку'
        ACCEPTED = 'accepted', 'Принято'
        REJECTED = 'rejected', 'Отклонено'

    resident = models.ForeignKey(
        Resident, on_delete=models.CASCADE, related_name='tasks',
        verbose_name='Резидент',
    )
    title = models.CharField('Название задания', max_length=255)
    issue_date = models.DateField('Дата выдачи', default=timezone.now)
    status = models.CharField(
        'Статус задания', max_length=16,
        choices=TaskStatus.choices, default=TaskStatus.ISSUED,
    )
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True,
        related_name='created_tasks', verbose_name='Кто выдал',
    )

    class Meta:
        verbose_name = 'Задание'
        verbose_name_plural = 'Задания'
        ordering = ['-issue_date']

    def __str__(self):
        return f'{self.title} — {self.resident.person.full_name}'


class JournalEntry(models.Model):
    class SubmissionStatus(models.TextChoices):
        PENDING = 'pending', 'На рассмотрении'
        ACCEPTED = 'accepted', 'Принято'
        REJECTED = 'rejected', 'Отклонено'

    task = models.ForeignKey(
        Task, on_delete=models.CASCADE, related_name='journal_entries',
        verbose_name='Задание',
    )
    sphere = models.CharField('Сфера', max_length=255)
    examples = models.TextField('Примеры', blank=True)

    accepted_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True,
        related_name='accepted_journal_entries', verbose_name='Кто принял',
        help_text='Должен быть пользователь с разрешением "может принимать задания".',
    )
    acceptance_date = models.DateField('Дата принятия', null=True, blank=True)
    submission_status = models.CharField(
        'Статус сдачи', max_length=16,
        choices=SubmissionStatus.choices, default=SubmissionStatus.PENDING,
    )
    comments = models.TextField('Комментарии', blank=True)

    created_at = models.DateTimeField('Создано', auto_now_add=True)

    class Meta:
        verbose_name = 'Запись журнала принятия'
        verbose_name_plural = 'Журнал принятия'
        ordering = ['-created_at']

    def __str__(self):
        return f'{self.task} — {self.get_submission_status_display()}'

    def clean(self):
        # Подстраховка на уровне модели/формы админки: тот, кто принимает
        # задание, должен иметь разрешение can_accept_tasks. Финальная
        # проверка на реальных API-эндпоинтах будет на шаге 6.
        if self.accepted_by_id and not getattr(self.accepted_by, 'can_accept_tasks', False):
            raise ValidationError(
                {'accepted_by': 'У этого пользователя нет разрешения принимать задания.'}
            )


class AIDynamics(models.Model):
    class DynamicsStatus(models.TextChoices):
        STABLE = 'stable', 'Стабильно'
        NEEDS_ATTENTION = 'needs_attention', 'Требует внимания'
        AT_RISK = 'at_risk', 'В зоне риска'

    resident = models.ForeignKey(
        Resident, on_delete=models.CASCADE, related_name='dynamics_records',
        verbose_name='Резидент',
    )
    assessment_date = models.DateField('Дата оценки', default=timezone.now)
    dynamics_score = models.DecimalField(
        'Оценка динамики', max_digits=5, decimal_places=2, null=True, blank=True,
    )
    dynamics_status = models.CharField(
        'Статус динамики', max_length=20,
        choices=DynamicsStatus.choices, default=DynamicsStatus.STABLE,
    )
    summary = models.TextField('Резюме', blank=True)
    recommendations = models.TextField('Рекомендации', blank=True)

    created_at = models.DateTimeField('Создано', auto_now_add=True)

    class Meta:
        verbose_name = 'Запись AI-динамики'
        verbose_name_plural = 'AI-Динамика'
        ordering = ['-assessment_date']

    def __str__(self):
        return f'{self.resident.person.full_name} — {self.assessment_date}'
