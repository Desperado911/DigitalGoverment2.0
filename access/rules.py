"""
Функции-помощники для проверки доступа. Используются в правах доступа
Django admin (шаг 5) и позже — в DRF-эндпоинтах (шаг 6).
"""
from people.models import Status


def _level(user):
    if user.is_superuser:
        return 999
    if getattr(user, 'can_manage_accounts', False):
        return 998
    if not getattr(user, 'person_id', None):
        return -1
    return user.person.status_level


def is_staff_level(user):
    """Волонтёр, интерн и выше (порог = уровень 'volunteer')."""
    from people.models import STATUS_LEVELS
    return _level(user) >= STATUS_LEVELS[Status.VOLUNTEER]


def is_consultant_or_above(user):
    from people.models import STATUS_LEVELS
    return _level(user) >= STATUS_LEVELS[Status.CONSULTANT]


def is_admin_or_chief(user):
    from people.models import STATUS_LEVELS
    return _level(user) >= STATUS_LEVELS[Status.CHIEF]


def can_view_resident_reports(user):
    """Волонтёр, интерн, консультант и выше — видят отчёты по резидентам."""
    return is_staff_level(user)


def can_view_volunteer_reports(user):
    """Консультант и выше — видят отчёты/сводки по волонтёрам и интернам."""
    return is_consultant_or_above(user)


def has_explicit_access(user, subject_person):
    """Точечный доступ, выданный вручную (см. AccessGrant), поверх уровня."""
    from .models import AccessGrant
    return AccessGrant.objects.filter(grantee=user, subject=subject_person).exists()
