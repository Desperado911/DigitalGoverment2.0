from django.contrib import admin

from .models import AIDynamics, JournalEntry, Resident, Task, TaskStatusHistory

from access.admin_mixins import ConsultantLevelAdminMixin, StaffLevelAdminMixin


class TaskInline(admin.TabularInline):
    model = Task
    extra = 0
    fields = ('title', 'issue_date', 'status', 'created_by')


class AIDynamicsInline(admin.TabularInline):
    model = AIDynamics
    extra = 0
    fields = ('assessment_date', 'dynamics_status', 'dynamics_score')

    def has_view_permission(self, request, obj=None):
        from access.rules import is_consultant_or_above
        return request.user.is_superuser or is_consultant_or_above(request.user)

    has_add_permission = has_view_permission
    has_change_permission = has_view_permission
    has_delete_permission = has_view_permission


@admin.register(Resident)
class ResidentAdmin(StaffLevelAdminMixin, admin.ModelAdmin):
    list_display = ('person', 'admission_date', 'curator')
    search_fields = ('person__full_name',)
    autocomplete_fields = ('person', 'curator')
    inlines = [TaskInline, AIDynamicsInline]


class JournalEntryInline(admin.TabularInline):
    model = JournalEntry
    extra = 0
    fields = ('sphere', 'accepted_by', 'acceptance_date', 'submission_status')

    def formfield_for_foreignkey(self, db_field, request, **kwargs):
        if db_field.name == 'accepted_by':
            from accounts.models import User
            kwargs['queryset'] = User.objects.filter(can_accept_tasks=True)
        return super().formfield_for_foreignkey(db_field, request, **kwargs)


@admin.register(Task)
class TaskAdmin(StaffLevelAdminMixin, admin.ModelAdmin):
    list_display = ('title', 'resident', 'status', 'issue_date', 'created_by')
    list_filter = ('status',)
    search_fields = ('title', 'resident__person__full_name')
    autocomplete_fields = ('resident', 'created_by')
    inlines = [JournalEntryInline]


@admin.register(JournalEntry)
class JournalEntryAdmin(StaffLevelAdminMixin, admin.ModelAdmin):
    list_display = ('task', 'sphere', 'accepted_by', 'submission_status', 'acceptance_date')
    list_filter = ('submission_status',)
    search_fields = ('task__title', 'sphere')
    autocomplete_fields = ('task',)

    def formfield_for_foreignkey(self, db_field, request, **kwargs):
        if db_field.name == 'accepted_by':
            from accounts.models import User
            kwargs['queryset'] = User.objects.filter(can_accept_tasks=True)
        return super().formfield_for_foreignkey(db_field, request, **kwargs)


@admin.register(AIDynamics)
class AIDynamicsAdmin(ConsultantLevelAdminMixin, admin.ModelAdmin):
    """
    Клинически чувствительные заметки — по умолчанию только консультант
    и выше. Если хотите открыть это волонтёрам/интернам тоже — просто
    поменяйте ConsultantLevelAdminMixin на StaffLevelAdminMixin выше.
    """
    list_display = ('resident', 'assessment_date', 'dynamics_status', 'dynamics_score')
    list_filter = ('dynamics_status',)
    search_fields = ('resident__person__full_name',)
    autocomplete_fields = ('resident',)

@admin.register(TaskStatusHistory)
class TaskStatusHistoryAdmin(StaffLevelAdminMixin, admin.ModelAdmin):
    list_display = ('task', 'from_status', 'to_status', 'changed_by', 'changed_at')
    list_filter = ('to_status',)
    search_fields = ('task__title',)
    autocomplete_fields = ('task', 'changed_by')
