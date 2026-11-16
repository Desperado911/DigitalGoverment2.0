import uuid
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
    admission_date = models.DateField('Дата поступления', default=timezone.localdate)
    curator = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True,
        related_name='curated_residents', verbose_name='Основной куратор',
    )
    notes = models.TextField('Заметки', blank=True)
    is_archived = models.BooleanField('В архиве', default=False)
    archived_at = models.DateTimeField('Дата архивирования', null=True, blank=True)

    class Meta:
        verbose_name = 'Резидент'
        verbose_name_plural = 'Резиденты'

    def __str__(self):
        return self.person.full_name


class Task(models.Model):
    class TaskStatus(models.TextChoices):
        ISSUED = 'issued', 'Выдано'
        IN_PROGRESS = 'in_progress', 'В процессе'
        CLOSED = 'closed', 'Закрыто'

    resident = models.ForeignKey(
        Resident, on_delete=models.CASCADE, related_name='tasks',
        verbose_name='Резидент',
    )
    title = models.CharField('Название задания', max_length=255)
    issue_date = models.DateField('Дата выдачи', default=timezone.localdate)
    status = models.CharField(
        'Статус задания', max_length=16,
        choices=TaskStatus.choices, default=TaskStatus.ISSUED,
    )
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True,
        related_name='created_tasks', verbose_name='Кто выдал',
    )
    due_date = models.DateField('Срок выполнения', null=True, blank=True)

    class Meta:
        verbose_name = 'Задание'
        verbose_name_plural = 'Задания'
        ordering = ['-issue_date']

    def __str__(self):
        return f'{self.title} — {self.resident.person.full_name}'


class TaskAcceptanceRecord(models.Model):
    class AcceptanceStatus(models.TextChoices):
        PENDING = 'pending', 'На проверке'
        ACCEPTED = 'accepted', 'Принято'
        REJECTED = 'rejected', 'Не принято'

    task = models.ForeignKey(
        Task, on_delete=models.CASCADE, related_name='acceptance_records',
        verbose_name='Задание',
    )
    sphere = models.CharField('Сфера', max_length=255, blank=True, default='')
    example_numbers = models.CharField('Номера примеров', max_length=255, blank=True, default='')
    accepted_by = models.CharField('Кто принял', max_length=255, blank=True, default='')
    accepted_date = models.DateField('Дата принятия', null=True, blank=True)
    status = models.CharField(
        'Статус сдачи', max_length=20,
        choices=AcceptanceStatus.choices, default=AcceptanceStatus.PENDING,
    )
    comment = models.TextField('Комментарий', blank=True, default='')
    created_at = models.DateTimeField('Создано', auto_now_add=True)

    class Meta:
        verbose_name = 'Запись журнала принятия'
        verbose_name_plural = 'Журнал принятия'
        ordering = ['-created_at', '-id']

    def __str__(self):
        return f'{self.task.title} — {self.get_status_display()}'


class TaskStatusHistory(models.Model):
    task = models.ForeignKey(
        Task, on_delete=models.CASCADE, related_name='status_history',
        verbose_name='Задание',
    )
    from_status = models.CharField(
        'Исходный статус', max_length=16, choices=Task.TaskStatus.choices, null=True, blank=True,
    )
    to_status = models.CharField(
        'Новый статус', max_length=16, choices=Task.TaskStatus.choices,
    )
    changed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True,
        verbose_name='Кто изменил',
    )
    changed_at = models.DateTimeField('Дата и время изменения', auto_now_add=True)
    comment = models.TextField('Комментарий', blank=True, default='')

    class Meta:
        verbose_name = 'История статуса задания'
        verbose_name_plural = 'История статусов заданий'
        ordering = ['-changed_at']

    def __str__(self):
        return f'{self.task.title}: {self.from_status} -> {self.to_status}'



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


class ResidentFunction(models.Model):
    vacated = models.BooleanField(default=False)
    resident = models.ForeignKey(
        Resident, on_delete=models.CASCADE, related_name='functions',
        verbose_name='Резидент',
    )
    name = models.CharField('Название функции', max_length=255)
    date_received = models.DateField('Дата получения', default=timezone.localdate)
    date_removed = models.DateField('Дата снятия', null=True, blank=True)
    comment = models.TextField('Примечание', blank=True, default='')

    created_at = models.DateTimeField('Создано', auto_now_add=True)

    class Meta:
        verbose_name = 'Функция резидента'
        verbose_name_plural = 'Функции резидентов'
        ordering = ['-date_received', '-id']

    def __str__(self):
        return f'{self.name} — {self.resident.person.full_name}'


class TechNote(models.Model):
    date = models.DateField('Дата', default=timezone.localdate)
    original_date = models.DateField('Первоначальная дата', null=True, blank=True)
    text = models.TextField('Текст записи')
    is_done = models.BooleanField('Выполнено', default=False)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True,
        related_name='tech_notes', verbose_name='Кто добавил',
    )
    created_at = models.DateTimeField('Создано', auto_now_add=True)

    class Meta:
        verbose_name = 'Запись тех. информации'
        verbose_name_plural = 'Журнал передач смен (Тех. информация)'
        ordering = ['-date', '-created_at']

    def save(self, *args, **kwargs):
        if not self.original_date:
            self.original_date = self.date or timezone.localdate()
        super().save(*args, **kwargs)

    def __str__(self):
        return f'{self.date}: {self.text[:30]}'


class Lecture(models.Model):
    date = models.DateField('Дата лекции', default=timezone.localdate)
    lecturer = models.CharField('Лектор', max_length=255)
    topic = models.CharField('Тема лекции', max_length=255)
    created_at = models.DateTimeField('Создано', auto_now_add=True)

    class Meta:
        verbose_name = 'Лекция'
        verbose_name_plural = 'График лекций'
        ordering = ['date', 'id']

    def __str__(self):
        return f'{self.date}: {self.lecturer} — {self.topic}'


class Trip(models.Model):
    date = models.DateField('Дата выезда', default=timezone.localdate)
    destination = models.CharField('Куда (цель/место)', max_length=255)
    participants = models.CharField('Кто едет / ответственный', max_length=255)
    note = models.TextField('Комментарий', blank=True, default='')
    created_at = models.DateTimeField('Создано', auto_now_add=True)

    class Meta:
        verbose_name = 'Выезд'
        verbose_name_plural = 'График выездов'
        ordering = ['date', 'id']

    def __str__(self):
        return f'{self.date}: {self.destination} ({self.participants})'




class WeeklyDynamics(models.Model):
    resident = models.ForeignKey(Resident, on_delete=models.CASCADE, related_name='weekly_dynamics')
    week_start = models.DateField('Начало недели')
    condition = models.TextField('Состояние за неделю', blank=True)
    call_report = models.TextField('Отчёт по звонку', blank=True)
    note = models.TextField('Примечание', blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['week_start', 'id']
        constraints = [models.UniqueConstraint(fields=['resident', 'week_start'], name='unique_resident_week')]


class ShiftMember(models.Model):
    """Версия состава смены, действующая в указанный период."""
    SHIFT_CHOICES = [(1, 'Первая смена'), (2, 'Вторая смена'), (3, 'Третья смена')]
    member_key = models.UUIDField(default=uuid.uuid4, editable=False, db_index=True)
    full_name = models.CharField('ФИО', max_length=255)
    role = models.CharField('Должность', max_length=100)
    is_lead = models.BooleanField('Старший смены', default=False)
    shift = models.PositiveSmallIntegerField(choices=SHIFT_CHOICES)
    start_date = models.DateField('С даты')
    end_date = models.DateField('По дату', null=True, blank=True)

    class Meta:
        ordering = ['shift', 'id']


class DutyDay(models.Model):
    date = models.DateField(unique=True)
    shift = models.PositiveSmallIntegerField(choices=ShiftMember.SHIFT_CHOICES, null=True, blank=True)

    class Meta:
        ordering = ['date']


class DutyException(models.Model):
    date = models.DateField()
    member = models.ForeignKey(ShiftMember, on_delete=models.CASCADE, related_name='duty_exceptions')
    on_duty = models.BooleanField()

    class Meta:
        constraints = [models.UniqueConstraint(fields=['date', 'member'], name='unique_member_duty_date')]
