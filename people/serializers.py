from rest_framework import serializers

from .models import Person, StatusHistory


class StatusHistorySerializer(serializers.ModelSerializer):
    status_display = serializers.CharField(source='get_status_display', read_only=True)

    def validate(self, attrs):
        from accounts.access_management import can_manage_users
        from accounts.models import User
        actor = self.context['request'].user
        people = {person.pk: person for person in (
            attrs.get('person'), self.instance.person if self.instance else None,
        ) if person is not None}
        for person in people.values():
            user = User.objects.filter(person=person).first()
            if not user:
                continue
            if not can_manage_users(actor):
                raise serializers.ValidationError('Роль сотрудника с аккаунтом меняется администратором в разделе «Доступы».')
            if user.is_superuser and not actor.is_superuser:
                raise serializers.ValidationError('Нельзя изменять роль технического администратора.')
            if user.pk == actor.pk and attrs.get('status', person.current_status) != person.current_status:
                raise serializers.ValidationError('Нельзя изменять собственную роль.')
        return attrs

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
