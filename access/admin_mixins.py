"""
Готовые миксины для ModelAdmin — чтобы не дублировать одну и ту же
логику прав в каждом admin.py. Подключаются первым базовым классом:

    class TaskAdmin(StaffLevelAdminMixin, admin.ModelAdmin):
        ...
"""
from .rules import is_admin_or_chief, is_consultant_or_above, is_staff_level


class StaffLevelAdminMixin:
    """
    Волонтёр, интерн и выше — видят раздел, могут добавлять/менять.
    Удалять — только админ/начальники, даже если раздел открыт остальным.
    """

    def has_module_permission(self, request):
        return request.user.is_superuser or is_staff_level(request.user)

    def has_view_permission(self, request, obj=None):
        return self.has_module_permission(request)

    def has_add_permission(self, request):
        return self.has_module_permission(request)

    def has_change_permission(self, request, obj=None):
        return self.has_module_permission(request)

    def has_delete_permission(self, request, obj=None):
        return request.user.is_superuser or is_admin_or_chief(request.user)


class ConsultantLevelAdminMixin(StaffLevelAdminMixin):
    """Консультант и выше — весь доступ к разделу; ниже — вообще не видят."""

    def has_module_permission(self, request):
        return request.user.is_superuser or is_consultant_or_above(request.user)


class AdminChiefOnlyAdminMixin(StaffLevelAdminMixin):
    """Только админ/начальники — просмотр, изменение, добавление, удаление."""

    def has_module_permission(self, request):
        return request.user.is_superuser or is_admin_or_chief(request.user)
