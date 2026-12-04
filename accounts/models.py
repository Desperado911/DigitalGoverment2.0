from django.contrib.auth.models import AbstractUser
from django.db import models
from django.db import transaction
from django.utils.crypto import salted_hmac


class User(AbstractUser):
    """
    Логин персонала. Резиденты в системе есть только как people.Person,
    без User — то есть у них физически не может быть аккаунта.

    person nullable, чтобы можно было создать технического суперпользователя
    (python manage.py createsuperuser) без карточки — но для реального
    сотрудника person обязательно нужно проставить в админке.
    """
    auth_version = models.PositiveIntegerField(default=0, editable=False)
    can_manage_accounts = models.BooleanField('Управляет доступами сотрудников', default=False)

    person = models.OneToOneField(
        'people.Person', on_delete=models.CASCADE,
        related_name='user', null=True, blank=True,
        verbose_name='Карточка человека',
    )

    can_accept_tasks = models.BooleanField(
        'Может принимать задания у резидентов', default=False,
        help_text='Выдаётся вручную админом/начальником, не зависит от статуса.',
    )

    def __str__(self):
        if self.person_id:
            return f'{self.username} — {self.person.full_name}'
        return self.username

    def save(self, *args, **kwargs):
        # Волонтёр и выше должен иметь доступ в /admin/ (это и есть наш
        # текущий интерфейс для персонала, пока нет отдельного фронта).
        # Ничего не отбираем автоматически — только выдаём is_staff,
        # если человек дорос до нужного уровня.
        if self.person_id:
            from people.models import STATUS_LEVELS, Status
            if self.person.status_level >= STATUS_LEVELS[Status.VOLUNTEER]:
                self.is_staff = True
        with transaction.atomic():
            if not self._state.adding:
                previous = type(self).objects.select_for_update().filter(pk=self.pk).values('password', 'is_active', 'can_manage_accounts', 'auth_version').first()
                fields = kwargs.get('update_fields')
                changed = previous and any(
                    (fields is None or field in fields) and previous[field] != getattr(self, field)
                    for field in ('password', 'is_active', 'can_manage_accounts')
                )
                if changed:
                    self.auth_version = previous['auth_version'] + 1
                    if fields is not None:
                        kwargs['update_fields'] = set(fields) | {'auth_version'}
                elif previous:
                    # Сохранение старого экземпляра не должно отменять отзыв входов.
                    self.auth_version = max(self.auth_version, previous['auth_version'])
            super().save(*args, **kwargs)

    def _get_session_auth_hash(self, secret=None):
        return salted_hmac(
            'accounts.User.session_auth_hash', f'{self.password}:{self.auth_version}',
            secret=secret, algorithm='sha256',
        ).hexdigest()
