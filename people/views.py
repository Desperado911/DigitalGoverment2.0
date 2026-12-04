from rest_framework import viewsets
from rest_framework.exceptions import ValidationError

from access.permissions import IsAdminOrChief, IsConsultantOrAbove, IsStaffLevel
from access.rules import is_consultant_or_above

from .models import Person, Status, StatusHistory
from .serializers import PersonSerializer, StatusHistorySerializer


class PersonViewSet(viewsets.ModelViewSet):
    """
    Волонтёр/интерн: видит только карточки резидентов.
    Консультант и выше: видит все карточки (включая волонтёров и коллег).
    Заводить новых людей и редактировать — консультант и выше.
    Удалять — только админ/начальники.
    Ровно та же логика, что в Django admin (см. people/admin.py) —
    не дублируем правила, только интерфейс другой.
    """
    serializer_class = PersonSerializer

    def perform_destroy(self, instance):
        if hasattr(instance, 'user'):
            raise ValidationError('У человека есть аккаунт. Отключите его в разделе «Доступы», чтобы сохранить историю.')
        super().perform_destroy(instance)

    def get_permissions(self):
        if self.action == 'destroy':
            return [IsAdminOrChief()]
        if self.action in ('create', 'update', 'partial_update'):
            return [IsConsultantOrAbove()]
        return [IsStaffLevel()]

    def get_queryset(self):
        user = self.request.user
        qs = Person.objects.all()
        if user.is_superuser or is_consultant_or_above(user):
            return qs
        return qs.filter(current_status=Status.RESIDENT)


class StatusHistoryViewSet(viewsets.ModelViewSet):
    """
    Смотреть — тот же круг, что и карточки (см. PersonViewSet).
    Менять статус — только админ/начальники (так же, как в admin).
    """
    serializer_class = StatusHistorySerializer

    def get_permissions(self):
        if self.action in ('create', 'update', 'partial_update', 'destroy'):
            return [IsAdminOrChief()]
        return [IsStaffLevel()]

    def get_queryset(self):
        user = self.request.user
        qs = StatusHistory.objects.all()
        if user.is_superuser or is_consultant_or_above(user):
            return qs
        return qs.filter(person__current_status=Status.RESIDENT)

    def perform_create(self, serializer):
        serializer.save(assigned_by=self.request.user)

    def perform_destroy(self, instance):
        if hasattr(instance.person, 'user'):
            raise ValidationError('История роли сотрудника с аккаунтом сохраняется. Измените текущую роль через «Доступы».')
        super().perform_destroy(instance)
