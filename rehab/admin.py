from django.contrib import admin

from .models import (
    AIDynamics, JournalEntry, Resident, ResidentFunction, Task, TaskAcceptanceRecord,
    TaskStatusHistory, TechNote,
)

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


class TaskAcceptanceRecordInline(admin.TabularInline):
    model = TaskAcceptanceRecord
    extra = 0
    fields = ('sphere', 'example_numbers', 'accepted_by', 'accepted_date', 'status', 'comment')


@admin.register(Task)
class TaskAdmin(StaffLevelAdminMixin, admin.ModelAdmin):
    list_display = ('title', 'resident', 'status', 'issue_date', 'created_by')
    list_filter = ('status',)
    search_fields = ('title', 'resident__person__full_name')
    autocomplete_fields = ('resident', 'created_by')
    fields = ('resident', 'title', 'status', 'issue_date', 'due_date', 'created_by')
    inlines = [TaskAcceptanceRecordInline]


@admin.register(TaskAcceptanceRecord)
class TaskAcceptanceRecordAdmin(StaffLevelAdminMixin, admin.ModelAdmin):
    list_display = ('task', 'sphere', 'accepted_by', 'accepted_date', 'status', 'created_at')
    list_filter = ('status',)
    search_fields = ('task__title', 'sphere', 'accepted_by')
    autocomplete_fields = ('task',)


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


@admin.register(TechNote)
class TechNoteAdmin(StaffLevelAdminMixin, admin.ModelAdmin):
    list_display = ('date', 'original_date', 'is_done', 'text', 'created_by', 'created_at')
    list_filter = ('is_done', 'date')
    search_fields = ('text',)
    autocomplete_fields = ('created_by',)


@admin.register(ResidentFunction)
class ResidentFunctionAdmin(StaffLevelAdminMixin, admin.ModelAdmin):
    list_display = ('name', 'resident', 'date_received', 'date_removed', 'comment')
    search_fields = ('name', 'resident__person__full_name')
    autocomplete_fields = ('resident',)
