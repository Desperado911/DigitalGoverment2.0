from django.contrib import admin

from .admin_mixins import AdminChiefOnlyAdminMixin
from .models import AccessGrant


@admin.register(AccessGrant)
class AccessGrantAdmin(AdminChiefOnlyAdminMixin, admin.ModelAdmin):
    list_display = ('grantee', 'subject', 'granted_by', 'created_at')
    search_fields = ('grantee__username', 'subject__full_name')
    autocomplete_fields = ('grantee', 'subject', 'granted_by')
