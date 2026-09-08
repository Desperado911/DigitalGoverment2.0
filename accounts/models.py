from django.contrib.auth.models import AbstractUser
from django.db import models


class User(AbstractUser):
    """
    Логин персонала. Резиденты в системе есть только как people.Person,
    без User — то есть у них физически не может быть аккаунта.

    person nullable, чтобы можно было создать технического суперпользователя
    (python manage.py createsuperuser) без карточки — но для реального
    сотрудника person обязательно нужно проставить в админке.
    """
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
        super().save(*args, **kwargs)
