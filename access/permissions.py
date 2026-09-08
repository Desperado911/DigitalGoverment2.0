"""
DRF-классы прав, обёртки над теми же функциями из access/rules.py,
которые уже используются в Django admin (шаг 5) — логика доступа
не дублируется, а переиспользуется.
"""
from rest_framework.permissions import BasePermission

from .rules import is_admin_or_chief, is_consultant_or_above, is_staff_level


class IsStaffLevel(BasePermission):
    """Волонтёр, интерн и выше."""

    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated and (
            request.user.is_superuser or is_staff_level(request.user)
        ))


class IsConsultantOrAbove(BasePermission):
    """Консультант и выше."""

    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated and (
            request.user.is_superuser or is_consultant_or_above(request.user)
        ))


class IsAdminOrChief(BasePermission):
    """Только админ/начальники."""

    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated and (
            request.user.is_superuser or is_admin_or_chief(request.user)
        ))
