from django.conf import settings
from django.db import models
from django.db.models import F
from django.utils import timezone


class Status(models.TextChoices):
    """
    Статусы человека в организации. Один и тот же человек может пройти
    через несколько статусов за свою историю (например, RESIDENT -> VOLUNTEER).
    """
    RESIDENT = 'resident', 'Резидент'
    VOLUNTEER = 'volunteer', 'Волонтёр'
    INTERN = 'intern', 'Интерн'
    CONSULTANT = 'consultant', 'Консультант'
    SENIOR_CONSULTANT = 'senior_consultant', 'Старший консультант'
    CHIEF = 'chief', 'Начальник'
    DIRECTOR = 'director', 'Директор'
    PROGRAM_LEAD = 'program_lead', 'Руководитель программы'
    ADMIN = 'admin', 'Админ'


# Условный "уровень" статуса — используется для быстрых проверок доступа
# по умолчанию (без ручных разрешений). Волонтёр и интерн — один уровень:
# оба по умолчанию видят отчёты по резидентам, но не видят отчёты друг о друге.
STATUS_LEVELS = {
    Status.RESIDENT: 0,
    Status.VOLUNTEER: 1,
    Status.INTERN: 1,
    Status.CONSULTANT: 2,
    Status.SENIOR_CONSULTANT: 3,
    Status.CHIEF: 4,
    Status.DIRECTOR: 5,
    Status.PROGRAM_LEAD: 4,
    Status.ADMIN: 5,
}


class Person(models.Model):
    """
    Единая карточка человека. Заводится один раз и не пересоздаётся при
    смене статуса — история статусов живёт отдельно в StatusHistory.

    У резидентов Person есть, а связанного accounts.User (логина) — нет,
    т.к. им доступ к системе не нужен.
    """
    full_name = models.CharField('ФИО', max_length=255)
    phone = models.CharField('Телефон', max_length=32, blank=True)
    email = models.EmailField('Email', blank=True)
    birth_date = models.DateField('Дата рождения', null=True, blank=True)
    iin = models.CharField('ИИН', max_length=12, blank=True, default='')
    id_number = models.CharField('Номер удостоверения', max_length=32, blank=True, default='')

    current_status = models.CharField(
        'Текущий статус',
        max_length=32,
        choices=Status.choices,
        default=Status.RESIDENT,
        help_text='Заполняется автоматически из истории статусов, вручную не менять.',
    )

    created_at = models.DateTimeField('Создан', auto_now_add=True)

    class Meta:
        verbose_name = 'Человек'
        verbose_name_plural = 'Люди'
        ordering = ['full_name']

    def __str__(self):
        return f'{self.full_name} ({self.get_current_status_display()})'

    @property
    def status_level(self):
        return STATUS_LEVELS.get(self.current_status, 0)

    def status_at_least(self, target_status):
        """Например: person.status_at_least(Status.CONSULTANT)"""
        return self.status_level >= STATUS_LEVELS.get(target_status, 0)


class StatusHistory(models.Model):
    """
    Одна запись = один период в одном статусе.
    Не удаляется и не переписывается при смене статуса — только
    закрывается (проставляется end_date), и создаётся новая запись.
    """
    person = models.ForeignKey(
        Person, on_delete=models.CASCADE, related_name='status_history',
        verbose_name='Человек',
    )
    status = models.CharField('Статус', max_length=32, choices=Status.choices)

    start_date = models.DateField('Начало периода', default=timezone.now)
    end_date = models.DateField('Конец периода', null=True, blank=True)

    assigned_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True,
        related_name='assigned_statuses', verbose_name='Кто назначил',
        help_text='Только админ/начальники могут менять статус — контролируется правами, не моделью.',
    )
    comment = models.TextField('Комментарий к смене статуса', blank=True)

    created_at = models.DateTimeField('Создано', auto_now_add=True)

    class Meta:
        verbose_name = 'Запись истории статуса'
        verbose_name_plural = 'История статусов'
        ordering = ['-start_date']

    def __str__(self):
        period = f'{self.start_date} — {self.end_date or "н.в."}'
        return f'{self.person.full_name}: {self.get_status_display()} ({period})'

    def save(self, *args, **kwargs):
        is_new = self._state.adding
        super().save(*args, **kwargs)

        if is_new and self.end_date is None:
            # Закрываем все другие открытые периоды этого человека,
            # кроме текущего, и обновляем "быстрый" статус на карточке.
            StatusHistory.objects.filter(
                person=self.person, end_date__isnull=True,
            ).exclude(pk=self.pk).update(end_date=self.start_date)

            Person.objects.filter(pk=self.person_id).update(current_status=self.status)
            # Роль могла измениться и через техническую админку: старые входы
            # не должны оставаться действительными после такого изменения.
            from django.apps import apps as django_apps
            UserModel = django_apps.get_model(settings.AUTH_USER_MODEL)
            UserModel.objects.filter(person_id=self.person_id).update(auth_version=F('auth_version') + 1)

            # Если новый статус — волонтёр и выше, а у человека уже есть
            # логин (accounts.User) — сразу открываем ему вход в /admin/.
            # Обратное (понижение) is_staff автоматически не отбирает —
            # это сознательно оставлено на решение админа/начальника.
            if STATUS_LEVELS.get(self.status, 0) >= STATUS_LEVELS[Status.VOLUNTEER]:
                from django.apps import apps as django_apps
                UserModel = django_apps.get_model(settings.AUTH_USER_MODEL)
                UserModel.objects.filter(person_id=self.person_id).update(is_staff=True)
