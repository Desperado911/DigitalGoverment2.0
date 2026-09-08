from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as DjangoUserAdmin

from access.admin_mixins import AdminChiefOnlyAdminMixin

from .models import User


@admin.register(User)
class UserAdmin(AdminChiefOnlyAdminMixin, DjangoUserAdmin):
    fieldsets = DjangoUserAdmin.fieldsets + (
        ('FAMILY REHAB', {'fields': ('person', 'can_accept_tasks')}),
    )
    list_display = ('username', 'person', 'can_accept_tasks', 'is_staff', 'is_superuser')
    list_filter = DjangoUserAdmin.list_filter + ('can_accept_tasks',)
