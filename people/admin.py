from django.contrib import admin
from django.core.exceptions import PermissionDenied

from access.rules import is_admin_or_chief, is_consultant_or_above, is_staff_level

from .models import Person, Status, StatusHistory


class StatusHistoryInline(admin.TabularInline):
    model = StatusHistory
    extra = 0
    fields = ('status', 'start_date', 'end_date', 'assigned_by', 'comment')
    readonly_fields = ('created_at',)

    def has_add_permission(self, request, obj=None):
        return request.user.is_superuser

    def has_change_permission(self, request, obj=None):
        return request.user.is_superuser

    def has_delete_permission(self, request, obj=None):
        return False


@admin.register(Person)
class PersonAdmin(admin.ModelAdmin):
    list_display = ('full_name', 'current_status', 'phone', 'email', 'created_at')
    list_filter = ('current_status',)
    search_fields = ('full_name', 'phone', 'email')
    inlines = [StatusHistoryInline]

    def has_module_permission(self, request):
        return request.user.is_superuser or is_staff_level(request.user)

    def has_view_permission(self, request, obj=None):
        return self.has_module_permission(request)

    def has_add_permission(self, request):
        # Заводить новых людей в систему — консультант и выше.
        return request.user.is_superuser or is_consultant_or_above(request.user)

    def has_change_permission(self, request, obj=None):
        return request.user.is_superuser or is_consultant_or_above(request.user)

    def has_delete_permission(self, request, obj=None):
        if obj is not None and hasattr(obj, 'user'):
            return False
        return request.user.is_superuser or is_admin_or_chief(request.user)

    def delete_queryset(self, request, queryset):
        if queryset.filter(user__isnull=False).exists():
            raise PermissionDenied('Нельзя удалять карточки людей с аккаунтами. Используйте отключение доступа.')
        super().delete_queryset(request, queryset)

    def get_queryset(self, request):
        qs = super().get_queryset(request)
        if request.user.is_superuser or is_consultant_or_above(request.user):
            return qs
        # Волонтёр/интерн: видят только карточки резидентов,
        # карточки друг друга (других волонтёров) — не видят.
        return qs.filter(current_status=Status.RESIDENT)


@admin.register(StatusHistory)
class StatusHistoryAdmin(admin.ModelAdmin):
    list_display = ('person', 'status', 'start_date', 'end_date', 'assigned_by')
    list_filter = ('status',)
    search_fields = ('person__full_name',)

    def has_module_permission(self, request):
        return request.user.is_superuser or is_staff_level(request.user)

    def has_view_permission(self, request, obj=None):
        return self.has_module_permission(request)

    def has_add_permission(self, request):
        return request.user.is_superuser

    def has_change_permission(self, request, obj=None):
        return request.user.is_superuser

    def has_delete_permission(self, request, obj=None):
        return False

    def get_queryset(self, request):
        qs = super().get_queryset(request)
        if request.user.is_superuser or is_consultant_or_above(request.user):
            return qs
        return qs.filter(person__current_status=Status.RESIDENT)
