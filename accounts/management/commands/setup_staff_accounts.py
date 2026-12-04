import os
import secrets
from pathlib import Path

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from accounts.models import User
from accounts.staff_plan import STAFF_ACCOUNT_PLAN
from people.models import Person, StatusHistory


class Command(BaseCommand):
    help = 'Подготовить согласованные аккаунты сотрудников. Desperado и его пароль не меняются. Без --apply только просмотр.'

    def add_arguments(self, parser):
        parser.add_argument('--apply', action='store_true')
        parser.add_argument('--credentials-file', type=Path)

    def handle(self, *args, **options):
        owner = User.objects.filter(username='Desperado', is_active=True, is_superuser=True).first()
        if not owner:
            raise CommandError('Активный владелец Desperado не найден. Автоматическое создание или повышение владельца запрещено.')
        pending = []
        existing = {user.username.casefold(): user for user in User.objects.select_related('person')}
        for username, name, role, top_access in STAFF_ACCOUNT_PLAN:
            user = existing.get(username.casefold())
            if user:
                if (user.username != username or user.is_superuser or not user.person_id or
                        user.person.full_name != name or user.person.current_status != role or
                        user.can_manage_accounts != top_access):
                    raise CommandError(f'{username}: найдена отличающаяся существующая запись. Нужна ручная сверка; пароль не изменён.')
                self.stdout.write(f'{username}: уже существует, без изменений')
                continue
            pending.append((username, name, role, top_access))
            self.stdout.write(f'{username}: создать; {name}; {role}; полный доступ={top_access}')
        if not options['apply']:
            self.stdout.write('Предварительный просмотр. Для создания нужны --apply и --credentials-file.')
            return
        if not pending:
            self.stdout.write('Все аккаунты уже существуют. Пароли и статусы не изменены.')
            return
        if not options['credentials_file']:
            raise CommandError('Укажите --credentials-file для сохранения новых паролей.')
        target = options['credentials_file'].resolve()
        root = Path(settings.BASE_DIR).resolve()
        if target.is_relative_to(root) and not target.is_relative_to(root / 'local-backups'):
            raise CommandError('Пароли нельзя сохранять среди исходников. Используйте local-backups или папку вне проекта.')
        target.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
        created_file = False
        try:
            with transaction.atomic():
                lines = ['Личные аккаунты Family Rehab', 'Пароли только для этого окружения. Не загружать в Git.', 'Desperado: существующий пароль не изменён.', '']
                for username, name, role, top_access in pending:
                    password = secrets.token_urlsafe(18)
                    person = Person.objects.create(full_name=name)
                    StatusHistory.objects.create(person=person, status=role, assigned_by=owner)
                    person.refresh_from_db()
                    User.objects.create_user(
                        username=username, password=password, person=person,
                        can_manage_accounts=top_access, can_accept_tasks=top_access, is_staff=True,
                    )
                    lines.extend([f'{name} ({role})', f'Логин: {username}', f'Пароль: {password}', ''])
                descriptor = os.open(target, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
                created_file = True
                with os.fdopen(descriptor, 'w', encoding='utf-8') as output:
                    output.write('\n'.join(lines))
        except Exception:
            if created_file:
                target.unlink(missing_ok=True)
            raise
        self.stdout.write(self.style.SUCCESS(f'Создано аккаунтов: {len(pending)}. Новые пароли сохранены: {target}'))
        self.stdout.write('Desperado, его пароль и действующие входы не изменены.')
