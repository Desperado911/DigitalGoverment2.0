from rest_framework import status, viewsets
from rest_framework.response import Response

from access.permissions import IsAdminOrChief, IsConsultantOrAbove, IsStaffLevel

from .models import AIDynamics, JournalEntry, Resident, Task, TaskStatusHistory
from .serializers import (
    AIDynamicsSerializer, JournalEntrySerializer, ResidentSerializer, TaskSerializer,
    TaskStatusHistorySerializer,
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

    def update(self, request, *args, **kwargs):
        partial = kwargs.pop('partial', False)
        instance = self.get_object()
        serializer = self.get_serializer(instance, data=request.data, partial=partial)
        serializer.is_valid(raise_exception=True)

        old_status = instance.status
        new_status = serializer.validated_data.get('status')

        if new_status is not None and new_status != old_status:
            if not instance.can_transition_to(new_status):
                return Response(
                    {'status': f'Недопустимый переход статуса: из {old_status} в {new_status}'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            self.perform_update(serializer)
            comment = serializer.validated_data.get('review_comment') or request.data.get('review_comment', '')
            changed_by = request.user if request.user and request.user.is_authenticated else None
            TaskStatusHistory.objects.create(
                task=instance,
                from_status=old_status,
                to_status=new_status,
                changed_by=changed_by,
                comment=comment,
            )
        else:
            self.perform_update(serializer)

        return Response(serializer.data)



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


class TaskStatusHistoryViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = TaskStatusHistorySerializer
    permission_classes = [IsStaffLevel]

    def get_queryset(self):
        queryset = TaskStatusHistory.objects.select_related('changed_by').order_by('-changed_at')
        task_id = self.request.query_params.get('task')
        if task_id:
            queryset = queryset.filter(task_id=task_id)
        return queryset

