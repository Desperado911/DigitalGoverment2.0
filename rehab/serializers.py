from rest_framework import serializers

from .models import AIDynamics, JournalEntry, Resident, Task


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
            'status', 'status_display', 'created_by',
        )
        read_only_fields = ('created_by',)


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
