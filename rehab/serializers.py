from django.contrib.auth import get_user_model
from django.db import transaction
from django.utils import timezone
from rest_framework import serializers

from people.models import Person, Status, StatusHistory
from people.serializers import PersonSerializer
from .models import (
    AIDynamics, JournalEntry, Lecture, Resident, ResidentFunction, Task, TaskAcceptanceRecord,
    TaskStatusHistory, TechNote, Trip,
)

User = get_user_model()


class ResidentSerializer(serializers.ModelSerializer):
    person = PersonSerializer(read_only=True)
    full_name = serializers.CharField(source='person.full_name', read_only=True)
    current_status = serializers.CharField(source='person.current_status', read_only=True)

    class Meta:
        model = Resident
        fields = ('id', 'person', 'full_name', 'current_status', 'admission_date', 'curator', 'notes',
                  'is_archived', 'archived_at')


class ResidentCreateSerializer(serializers.Serializer):
    full_name = serializers.CharField(required=True, max_length=255)
    phone = serializers.CharField(required=False, allow_blank=True, default='')
    iin = serializers.CharField(required=False, allow_blank=True, default='')
    id_number = serializers.CharField(required=False, allow_blank=True, default='')
    birth_date = serializers.DateField(required=False, allow_null=True, default=None)
    admission_date = serializers.DateField(required=True, allow_null=False)
    notes = serializers.CharField(required=False, allow_blank=True, default='')

    def validate_full_name(self, value):
        if not value or not value.strip():
            raise serializers.ValidationError('ФИО обязательно для заполнения.')
        return value.strip()

    def create(self, validated_data):
        full_name = validated_data['full_name']
        phone = validated_data.get('phone') or ''
        iin = validated_data.get('iin') or ''
        id_number = validated_data.get('id_number') or ''
        birth_date = validated_data.get('birth_date')
        admission_date = validated_data['admission_date']
        notes = validated_data.get('notes') or ''

        with transaction.atomic():
            person = Person.objects.create(
                full_name=full_name,
                phone=phone,
                iin=iin,
                id_number=id_number,
                birth_date=birth_date,
                current_status=Status.RESIDENT,
            )

            request = self.context.get('request')
            assigned_by = (
                request.user if request and hasattr(request, 'user') and request.user.is_authenticated else None
            )

            StatusHistory.objects.create(
                person=person,
                status=Status.RESIDENT,
                start_date=admission_date,
                assigned_by=assigned_by,
            )

            resident = Resident.objects.create(
                person=person,
                admission_date=admission_date,
                notes=notes,
            )

        return resident

    def to_representation(self, instance):
        return ResidentSerializer(instance, context=self.context).data


class ResidentUpdateSerializer(serializers.Serializer):
    full_name = serializers.CharField(required=False, max_length=255)
    phone = serializers.CharField(required=False, allow_blank=True)
    iin = serializers.CharField(required=False, allow_blank=True)
    id_number = serializers.CharField(required=False, allow_blank=True)
    birth_date = serializers.DateField(required=False, allow_null=True)
    admission_date = serializers.DateField(required=False, allow_null=False)
    notes = serializers.CharField(required=False, allow_blank=True)

    def validate_full_name(self, value):
        if value is not None and not value.strip():
            raise serializers.ValidationError('ФИО не может быть пустым.')
        return value.strip() if value else value

    def update(self, instance, validated_data):
        person = instance.person

        person_updated = False
        if 'full_name' in validated_data:
            person.full_name = validated_data['full_name']
            person_updated = True
        if 'phone' in validated_data:
            person.phone = validated_data['phone'] or ''
            person_updated = True
        if 'iin' in validated_data:
            person.iin = validated_data['iin'] or ''
            person_updated = True
        if 'id_number' in validated_data:
            person.id_number = validated_data['id_number'] or ''
            person_updated = True
        if 'birth_date' in validated_data:
            person.birth_date = validated_data['birth_date']
            person_updated = True

        resident_updated = False
        if 'admission_date' in validated_data:
            instance.admission_date = validated_data['admission_date']
            resident_updated = True
        if 'notes' in validated_data:
            instance.notes = validated_data['notes'] or ''
            resident_updated = True

        with transaction.atomic():
            if person_updated:
                person.save()
            if resident_updated:
                instance.save()

        return instance

    def to_representation(self, instance):
        return ResidentSerializer(instance, context=self.context).data


class TaskSerializer(serializers.ModelSerializer):
    status_display = serializers.CharField(source='get_status_display', read_only=True)
    resident_name = serializers.CharField(source='resident.person.full_name', read_only=True)

    class Meta:
        model = Task
        fields = (
            'id', 'resident', 'resident_name', 'title', 'issue_date',
            'due_date', 'status', 'status_display', 'created_by',
        )
        read_only_fields = ('created_by',)


class TaskAcceptanceRecordSerializer(serializers.ModelSerializer):
    status_display = serializers.CharField(source='get_status_display', read_only=True)

    class Meta:
        model = TaskAcceptanceRecord
        fields = (
            'id', 'task', 'sphere', 'example_numbers', 'accepted_by',
            'accepted_date', 'status', 'status_display', 'comment', 'created_at',
        )
        read_only_fields = ('created_at',)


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


class TechNoteSerializer(serializers.ModelSerializer):
    created_by_name = serializers.CharField(source='created_by.get_full_name', read_only=True)

    class Meta:
        model = TechNote
        fields = (
            'id', 'date', 'original_date', 'text', 'is_done',
            'created_by', 'created_by_name', 'created_at',
        )
        read_only_fields = ('created_by', 'created_at')


class ResidentFunctionSerializer(serializers.ModelSerializer):
    resident_name = serializers.CharField(source='resident.person.full_name', read_only=True)

    def validate(self, attrs):
        start = attrs.get('date_received', getattr(self.instance, 'date_received', None))
        end = attrs.get('date_removed', getattr(self.instance, 'date_removed', None))
        if start and end and end < start:
            raise serializers.ValidationError({'date_removed': 'Дата окончания не может быть раньше даты начала.'})
        return attrs

    class Meta:
        model = ResidentFunction
        fields = (
            'id', 'resident', 'resident_name', 'name', 'date_received',
            'date_removed', 'comment', 'created_at',
        )
        read_only_fields = ('created_at',)


class LectureSerializer(serializers.ModelSerializer):
    class Meta:
        model = Lecture
        fields = ('id', 'date', 'lecturer', 'topic', 'created_at')
        read_only_fields = ('created_at',)


class TripSerializer(serializers.ModelSerializer):
    class Meta:
        model = Trip
        fields = ('id', 'date', 'destination', 'participants', 'note', 'created_at')
        read_only_fields = ('created_at',)


