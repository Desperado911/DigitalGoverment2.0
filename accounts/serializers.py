from rest_framework import serializers

from access.rules import is_admin_or_chief, is_consultant_or_above, is_staff_level

from .models import User
from .access_management import can_manage_users


class MeSerializer(serializers.ModelSerializer):
    """
    Отдаёт фронту не только "кто я", но и сразу готовые флаги прав —
    чтобы React/Vue не дублировал логику уровней статуса у себя,
    а просто прятал/показывал разделы меню по этим булевым полям.

    Безопасная версия: если у пользователя нет связанной Person-карточки,
    сериализатор должен не падать с 500, а вернуть null-поля.
    """
    full_name = serializers.SerializerMethodField()
    current_status = serializers.SerializerMethodField()
    current_status_display = serializers.SerializerMethodField()

    is_staff_level = serializers.SerializerMethodField()
    is_consultant_or_above = serializers.SerializerMethodField()
    is_admin_or_chief = serializers.SerializerMethodField()
    can_manage_users = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = (
            'id', 'username', 'full_name', 'current_status', 'current_status_display',
            'can_accept_tasks', 'is_superuser',
            'is_staff_level', 'is_consultant_or_above', 'is_admin_or_chief',
            'can_manage_users',
        )

    def _person(self, obj):
        return getattr(obj, 'person', None)

    def get_full_name(self, obj):
        person = self._person(obj)
        return person.full_name if person else None

    def get_current_status(self, obj):
        person = self._person(obj)
        return person.current_status if person else None

    def get_current_status_display(self, obj):
        person = self._person(obj)
        if not person:
            return None
        return person.get_current_status_display()

    def get_is_staff_level(self, obj):
        return obj.is_superuser or is_staff_level(obj)

    def get_is_consultant_or_above(self, obj):
        return obj.is_superuser or is_consultant_or_above(obj)

    def get_is_admin_or_chief(self, obj):
        return obj.is_superuser or is_admin_or_chief(obj)

    def get_can_manage_users(self, obj):
        return can_manage_users(obj)
