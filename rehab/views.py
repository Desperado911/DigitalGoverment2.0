from rest_framework import viewsets

from access.permissions import IsAdminOrChief, IsConsultantOrAbove, IsStaffLevel

from .models import AIDynamics, JournalEntry, Resident, Task
from .serializers import (
    AIDynamicsSerializer, JournalEntrySerializer, ResidentSerializer, TaskSerializer,
)


class ResidentViewSet(viewsets.ModelViewSet):
    """Волонтёр и выше — видят и работают. Удаляют только админ/начальники."""
    queryset = Resident.objects.select_related('person', 'curator')
    serializer_class = ResidentSerializer

    def get_permissions(self):
        if self.action == 'destroy':
            return [IsAdminOrChief()]
        return [IsStaffLevel()]


class TaskViewSet(viewsets.ModelViewSet):
    queryset = Task.objects.select_related('resident__person', 'created_by')
    serializer_class = TaskSerializer

    def get_permissions(self):
        if self.action == 'destroy':
            return [IsAdminOrChief()]
        return [IsStaffLevel()]

    def perform_create(self, serializer):
        serializer.save(created_by=self.request.user)


class JournalEntryViewSet(viewsets.ModelViewSet):
    queryset = JournalEntry.objects.select_related('task__resident__person', 'accepted_by')
    serializer_class = JournalEntrySerializer

    def get_permissions(self):
        if self.action == 'destroy':
            return [IsAdminOrChief()]
        return [IsStaffLevel()]


class AIDynamicsViewSet(viewsets.ModelViewSet):
    """
    Консультант и выше — весь доступ. Волонтёр/интерн вообще не видят
    этот раздел (та же граница, что и в admin — см. AIDynamicsAdmin).
    """
    queryset = AIDynamics.objects.select_related('resident__person')
    serializer_class = AIDynamicsSerializer
    permission_classes = [IsConsultantOrAbove]
