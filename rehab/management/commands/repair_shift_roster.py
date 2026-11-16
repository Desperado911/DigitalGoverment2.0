"""Явная разовая сверка согласованных изменений состава на 16.11.2026.

По умолчанию только предварительный просмотр. Совпадения имён других
участников никогда не объединяются автоматически.
"""
from datetime import date, timedelta

from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.db.models import F

from rehab.models import DutyException, ShiftMember


def merge_confirmed_person(name):
    versions = list(ShiftMember.objects.select_for_update().filter(full_name=name).order_by('start_date', 'id'))
    if not versions:
        return
    identity = versions[0].member_key
    if len({member.member_key for member in versions}) == 1:
        return
    # Включаем все версии найденных людей, даже если имя ранее исправляли.
    keys = {member.member_key for member in versions}
    versions = list(ShiftMember.objects.select_for_update().filter(member_key__in=keys).order_by('start_date', 'id'))
    active_periods = [member for member in versions if not member.end_date or member.end_date >= member.start_date]
    for index, member in enumerate(active_periods[:-1]):
        next_start = active_periods[index + 1].start_date
        if member.end_date is None or member.end_date >= next_start:
            member.end_date = next_start - timedelta(days=1)
            member.save(update_fields=['end_date'])
    ShiftMember.objects.filter(member_key__in=keys).update(member_key=identity)
    # Исключение должно принадлежать версии, действующей в день дежурства.
    # При конфликте сохраняем отметку уже существующей актуальной версии.
    for exception in DutyException.objects.filter(member__member_key=identity).order_by('date', 'id'):
        owner = next((member for member in reversed(active_periods)
                      if member.start_date <= exception.date and
                      (not member.end_date or exception.date <= member.end_date)), None)
        if owner and owner.pk != exception.member_id:
            DutyException.objects.get_or_create(
                member=owner, date=exception.date, defaults={'on_duty': exception.on_duty},
            )
            exception.delete()


def correct_from(name, effective, **changes):
    candidates = ShiftMember.objects.select_for_update().filter(full_name=name, start_date__lte=effective).exclude(end_date__lt=F('start_date'))
    active = [member for member in candidates if not member.end_date or member.end_date >= effective]
    if len(active) != 1:
        raise CommandError(f'{name}: ожидалась одна действующая запись, найдено {len(active)}. Нужна ручная сверка.')
    member = active[0]
    if all(getattr(member, field) == value for field, value in changes.items()):
        return
    if member.start_date == effective:
        for field, value in changes.items():
            setattr(member, field, value)
        member.save(update_fields=list(changes))
    else:
        values = {field: getattr(member, field) for field in ('member_key', 'full_name', 'role', 'is_lead', 'shift', 'end_date')}
        values.update(changes)
        revised = ShiftMember.objects.create(**values, start_date=effective)
        member.end_date = effective - timedelta(days=1)
        member.save(update_fields=['end_date'])
        DutyException.objects.filter(member=member, date__gte=effective).update(member=revised)


class Command(BaseCommand):
    help = 'Сверить Манаса, Валеру, Микаэля, должности и уход Жандоса на 16.11.2026. Без --apply изменения не сохраняются.'

    def add_arguments(self, parser):
        parser.add_argument('--apply', action='store_true', help='Сохранить проверенные изменения.')

    @transaction.atomic
    def handle(self, *args, **options):
        effective = date(2026, 11, 16)
        for name in ('Манас', 'Валера', 'Микаэль'):
            merge_confirmed_person(name)
        correct_from('Жармухан', effective, role='волонтер')
        correct_from('Валера', effective, role='консультант', is_lead=True, shift=3)
        keys = set(ShiftMember.objects.filter(full_name='Жандос').values_list('member_key', flat=True))
        if len(keys) > 1:
            raise CommandError('Для Жандоса найдены разные люди. Нужна ручная сверка.')
        if keys:
            for member in ShiftMember.objects.select_for_update().filter(member_key__in=keys):
                if not member.end_date or member.end_date >= effective:
                    member.end_date = max(effective, member.start_date) - timedelta(days=1)
                    member.save(update_fields=['end_date'])
            DutyException.objects.filter(member__member_key__in=keys, date__gte=effective).delete()
        for name in ('Манас', 'Валера', 'Микаэль', 'Жармухан', 'Жандос'):
            rows = ShiftMember.objects.filter(full_name=name, start_date__lte=effective).exclude(end_date__lt=effective)
            self.stdout.write(f'{name}: ' + (', '.join(f'смена {member.shift}, {member.role}, первым={member.is_lead}' for member in rows) or 'не в действующем составе'))
        if options['apply']:
            self.stdout.write(self.style.SUCCESS('Изменения состава сохранены. История дежурств сохранена.'))
        else:
            transaction.set_rollback(True)
            self.stdout.write('Предварительный просмотр. Для сохранения используйте --apply.')
