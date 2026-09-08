from django.conf import settings
from django.db import models


class AccessGrant(models.Model):
    """
    Точечное разрешение "сверху" базовой логики по уровням статуса.
    Пример: интерну открыли доступ к конкретному резиденту, хотя по
    умолчанию интерны видят всех резидентов — или наоборот, в будущем
    можно будет через эту же таблицу кому-то доступ забирать/сужать.

    На шаге 3 таблица только заводится (задел на будущее) — жёсткая
    проверка "видно только то, что явно выдано" пока не включена нигде
    в коде, всё видно по умолчанию согласно уровню статуса.
    """
    grantee = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE,
        related_name='access_grants', verbose_name='Кому выдан доступ',
    )
    subject = models.ForeignKey(
        'people.Person', on_delete=models.CASCADE,
        related_name='granted_to', verbose_name='К чьей карточке',
    )
    granted_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True,
        related_name='granted_access', verbose_name='Кто выдал',
    )
    note = models.CharField('Комментарий', max_length=255, blank=True)
    created_at = models.DateTimeField('Выдано', auto_now_add=True)

    class Meta:
        verbose_name = 'Точечный доступ'
        verbose_name_plural = 'Точечные доступы'
        unique_together = ('grantee', 'subject')

    def __str__(self):
        return f'{self.grantee} -> {self.subject}'
