from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as DjangoUserAdmin

from access.admin_mixins import AdminChiefOnlyAdminMixin

from .models import User


@admin.register(User)
class UserAdmin(AdminChiefOnlyAdminMixin, DjangoUserAdmin):
    def has_module_permission(self, request):
        # Администраторы сайта управляют сотрудниками через безопасный API.
        # Django UserAdmin содержит технические права, включая superuser.
        return request.user.is_superuser

    def has_delete_permission(self, request, obj=None):
        return False

    fieldsets = DjangoUserAdmin.fieldsets + (
        ('FAMILY REHAB', {'fields': ('person', 'can_accept_tasks', 'can_manage_accounts')}),
    )
    list_display = ('username', 'person', 'is_active', 'can_accept_tasks', 'is_staff', 'is_superuser')
    list_filter = DjangoUserAdmin.list_filter + ('can_accept_tasks',)
