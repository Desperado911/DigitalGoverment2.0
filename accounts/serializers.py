from rest_framework import serializers

from access.rules import is_admin_or_chief, is_consultant_or_above, is_staff_level

from .models import User


class MeSerializer(serializers.ModelSerializer):
    """
    Отдаёт фронту не только "кто я", но и сразу готовые флаги прав —
    чтобы React/Vue не дублировал логику уровней статуса у себя,
    а просто прятал/показывал разделы меню по этим булевым полям.
    """
    full_name = serializers.CharField(source='person.full_name', default=None, read_only=True)
    current_status = serializers.CharField(source='person.current_status', default=None, read_only=True)
    current_status_display = serializers.CharField(
        source='person.get_current_status_display', default=None, read_only=True,
    )

    is_staff_level = serializers.SerializerMethodField()
    is_consultant_or_above = serializers.SerializerMethodField()
    is_admin_or_chief = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = (
            'id', 'username', 'full_name', 'current_status', 'current_status_display',
            'can_accept_tasks', 'is_superuser',
            'is_staff_level', 'is_consultant_or_above', 'is_admin_or_chief',
        )

    def get_is_staff_level(self, obj):
        return obj.is_superuser or is_staff_level(obj)

    def get_is_consultant_or_above(self, obj):
        return obj.is_superuser or is_consultant_or_above(obj)

    def get_is_admin_or_chief(self, obj):
        return obj.is_superuser or is_admin_or_chief(obj)
