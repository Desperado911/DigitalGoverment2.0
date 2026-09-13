from rest_framework import serializers

from .models import AIDynamics, JournalEntry, Resident, Task, TaskStatusHistory


class ResidentSerializer(serializers.ModelSerializer):
    full_name = serializers.CharField(source='person.full_name', read_only=True)
    current_status = serializers.CharField(source='person.current_status', read_only=True)

    class Meta:
        model = Resident
        fields = ('id', 'person', 'full_name', 'current_status', 'admission_date', 'curator', 'notes')


class TaskSerializer(serializers.ModelSerializer):
    status_display = serializers.CharField(source='get_status_display', read_only=True)
    resident_name = serializers.CharField(source='resident.person.full_name', read_only=True)

    class Meta:
        model = Task
        fields = (
            'id', 'resident', 'resident_name', 'title', 'issue_date',
            'due_date', 'assigned_to', 'review_comment',
            'status', 'status_display', 'created_by',
        )
        read_only_fields = ('created_by',)


class TaskStatusHistorySerializer(serializers.ModelSerializer):
    from_status_display = serializers.CharField(source='get_from_status_display', read_only=True)
    to_status_display = serializers.CharField(source='get_to_status_display', read_only=True)
    changed_by_name = serializers.CharField(source='changed_by.get_full_name', read_only=True)

    class Meta:
        model = TaskStatusHistory
        fields = (
            'id', 'task', 'from_status', 'from_status_display',
            'to_status', 'to_status_display', 'changed_by', 'changed_by_name',
            'changed_at', 'comment',
        )



class JournalEntrySerializer(serializers.ModelSerializer):
    submission_status_display = serializers.CharField(source='get_submission_status_display', read_only=True)

    class Meta:
        model = JournalEntry
        fields = (
            'id', 'task', 'sphere', 'examples', 'accepted_by',
            'acceptance_date', 'submission_status', 'submission_status_display',
            'comments', 'created_at',
        )
        read_only_fields = ('created_at',)

    def validate_accepted_by(self, user):
        # Та же проверка, что в admin (JournalEntry.clean()) — дублируем
        # здесь явно, потому что DRF не гарантированно вызывает clean()
        # у модели при сохранении через сериализатор.
        if user is not None and not user.can_accept_tasks:
            raise serializers.ValidationError(
                'У этого пользователя нет разрешения принимать задания.'
            )
        return user


class AIDynamicsSerializer(serializers.ModelSerializer):
    dynamics_status_display = serializers.CharField(source='get_dynamics_status_display', read_only=True)
    resident_name = serializers.CharField(source='resident.person.full_name', read_only=True)

    class Meta:
        model = AIDynamics
        fields = (
            'id', 'resident', 'resident_name', 'assessment_date',
            'dynamics_score', 'dynamics_status', 'dynamics_status_display',
            'summary', 'recommendations', 'created_at',
        )
        read_only_fields = ('created_at',)
