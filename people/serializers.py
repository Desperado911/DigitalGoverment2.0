from rest_framework import serializers

from .models import Person, StatusHistory


class StatusHistorySerializer(serializers.ModelSerializer):
    status_display = serializers.CharField(source='get_status_display', read_only=True)

    class Meta:
        model = StatusHistory
        fields = (
            'id', 'person', 'status', 'status_display',
            'start_date', 'end_date', 'assigned_by', 'comment', 'created_at',
        )
        read_only_fields = ('created_at',)


class PersonSerializer(serializers.ModelSerializer):
    current_status_display = serializers.CharField(source='get_current_status_display', read_only=True)

    class Meta:
        model = Person
        fields = (
            'id', 'full_name', 'phone', 'email', 'birth_date', 'iin', 'id_number',
            'current_status', 'current_status_display', 'created_at',
        )
        read_only_fields = ('current_status', 'created_at')
