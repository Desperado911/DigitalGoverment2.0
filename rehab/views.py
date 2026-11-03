from django.db.models import Q
from django.utils import timezone
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.views import APIView

from access.permissions import IsAdminOrChief, IsConsultantOrAbove, IsStaffLevel

from .models import (
    AIDynamics, JournalEntry, Lecture, Resident, ResidentFunction, Task, TaskAcceptanceRecord,
    TaskStatusHistory, TechNote, Trip,
)
from .serializers import (
    AIDynamicsSerializer, JournalEntrySerializer, LectureSerializer, ResidentCreateSerializer, ResidentFunctionSerializer,
    ResidentSerializer, ResidentUpdateSerializer, TaskAcceptanceRecordSerializer, TaskSerializer,
    TaskStatusHistorySerializer, TechNoteSerializer, TripSerializer,
)


class ResidentViewSet(viewsets.ModelViewSet):
    """Волонтёр и выше — видят и работают. Удаляют только админ/начальники.
    По умолчанию возвращает только НЕ архивных. ?archived=true — только архивных.
    """
    serializer_class = ResidentSerializer

    def get_queryset(self):
        qs = Resident.objects.select_related('person', 'curator')
        if self.request.query_params.get('archived') == 'true':
            return qs.filter(is_archived=True)
        return qs.filter(is_archived=False)

    def get_serializer_class(self):
        if self.action == 'create':
            return ResidentCreateSerializer
        if self.action in ('update', 'partial_update'):
            return ResidentUpdateSerializer
        return ResidentSerializer

    def get_permissions(self):
        if self.action == 'destroy':
            return [IsAdminOrChief()]
        return [IsStaffLevel()]

    @action(detail=True, methods=['post'], url_path='archive')
    def archive(self, request, pk=None):
        """Отправляет резидента в архив."""
        resident = self.get_object()
        if resident.is_archived:
            return Response({'detail': 'Уже в архиве.'}, status=status.HTTP_400_BAD_REQUEST)
        resident.is_archived = True
        resident.archived_at = timezone.now()
        resident.save(update_fields=['is_archived', 'archived_at'])
        return Response(ResidentSerializer(resident).data)

    @action(detail=True, methods=['post'], url_path='unarchive')
    def unarchive(self, request, pk=None):
        """Возвращает резидента из архива."""
        # unarchive должен работать на архивном, поэтому ищем без фильтра
        resident = Resident.objects.select_related('person', 'curator').get(pk=pk)
        if not resident.is_archived:
            return Response({'detail': 'Не в архиве.'}, status=status.HTTP_400_BAD_REQUEST)
        resident.is_archived = False
        resident.archived_at = None
        resident.save(update_fields=['is_archived', 'archived_at'])
        return Response(ResidentSerializer(resident).data)


class TaskViewSet(viewsets.ModelViewSet):
    queryset = Task.objects.select_related('resident__person', 'created_by')
    serializer_class = TaskSerializer
    permission_classes = [IsStaffLevel]

    def perform_create(self, serializer):
        serializer.save(created_by=self.request.user)

    def update(self, request, *args, **kwargs):
        partial = kwargs.pop('partial', False)
        instance = self.get_object()
        serializer = self.get_serializer(instance, data=request.data, partial=partial)
        serializer.is_valid(raise_exception=True)
        self.perform_update(serializer)
        return Response(serializer.data)


class TaskAcceptanceRecordViewSet(viewsets.ModelViewSet):
    serializer_class = TaskAcceptanceRecordSerializer
    permission_classes = [IsStaffLevel]

    def get_queryset(self):
        queryset = TaskAcceptanceRecord.objects.select_related('task').order_by('-created_at', '-id')
        task_id = self.request.query_params.get('task')
        if task_id:
            queryset = queryset.filter(task_id=task_id)
        return queryset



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


class ResidentFunctionViewSet(viewsets.ModelViewSet):
    queryset = ResidentFunction.objects.select_related('resident__person').all()
    serializer_class = ResidentFunctionSerializer
    permission_classes = [IsStaffLevel]

    def get_queryset(self):
        queryset = super().get_queryset()
        resident_id = self.request.query_params.get('resident')
        if resident_id:
            queryset = queryset.filter(resident_id=resident_id)
        return queryset


class TechNoteViewSet(viewsets.ModelViewSet):
    serializer_class = TechNoteSerializer
    permission_classes = [IsStaffLevel]

    def get_queryset(self):
        today = timezone.localdate()
        # Show all notes where date <= today and is_done=False, OR date == today
        return TechNote.objects.filter(
            Q(date__lte=today, is_done=False) | Q(date=today)
        ).select_related('created_by').order_by('-date', '-created_at')

    def perform_create(self, serializer):
        serializer.save(
            created_by=self.request.user if self.request.user and self.request.user.is_authenticated else None
        )


class DashboardSummaryView(APIView):
    permission_classes = [IsStaffLevel]

    def get(self, request):
        # Только НЕ архивные резиденты попадают в дашборд
        residents = Resident.objects.select_related('person').prefetch_related('tasks', 'functions').filter(is_archived=False)
        result = []
        today = timezone.localdate()
        for res in residents:
            tasks_list = list(res.tasks.all())
            tasks_list.sort(key=lambda t: (t.issue_date, t.id), reverse=True)
            latest_task = tasks_list[0] if tasks_list else None

            # Исключаем недействительные имена ('нет', '-', '—' и т.д.)
            funcs_list = [
                f for f in res.functions.all()
                if f.date_received <= today and f.name and f.name.strip().lower() not in ('нет', '-', '—', 'none', '')
            ]
            funcs_list.sort(key=lambda f: (f.date_received, f.id), reverse=True)

            # Проверяем, есть ли функция, назначенная сегодня
            has_newer = any(f.date_received == today for f in funcs_list)

            # Актуальными считаются только те функции, срок которых ещё не истёк
            active_funcs = []
            for f in funcs_list:
                if f.date_removed is None:
                    active_funcs.append(f)
                elif f.date_removed > today:
                    active_funcs.append(f)
                elif f.date_removed == today and (f.date_received == today or not has_newer):
                    # Если срок оканчивается сегодня, но новая функция ещё не назначена
                    active_funcs.append(f)

            # Резидент может нести максимум 2 активные функции (самые свежие)
            active_funcs = active_funcs[:2]

            func_name = None
            func_period = None
            if active_funcs:
                func_name = ", ".join(f.name for f in active_funcs)
                periods = []
                for f in active_funcs:
                    start_str = f.date_received.strftime('%Y-%m-%d')
                    end_str = f.date_removed.strftime('%Y-%m-%d') if f.date_removed else 'н.в.'
                    if len(active_funcs) > 1:
                        periods.append(f"{f.name}: {start_str} — {end_str}")
                    else:
                        periods.append(f"{start_str} — {end_str}")
                func_period = "; ".join(periods)

            result.append({
                'id': res.id,
                'full_name': res.person.full_name,
                'admission_date': res.admission_date,
                'latest_task_title': latest_task.title if latest_task else None,
                'latest_task_date': latest_task.issue_date if latest_task else None,
                'function': func_name,
                'function_period': func_period,
                'notes': res.notes or '',
            })
        return Response(result)


class LectureViewSet(viewsets.ModelViewSet):
    serializer_class = LectureSerializer
    permission_classes = [IsStaffLevel]

    def get_queryset(self):
        qs = Lecture.objects.all().order_by('date', 'id')
        month = self.request.query_params.get('month')
        if month:
            try:
                parts = month.split('-')
                if len(parts) >= 2:
                    year, m = int(parts[0]), int(parts[1])
                    qs = qs.filter(date__year=year, date__month=m)
            except (ValueError, TypeError):
                pass
        return qs


class TripViewSet(viewsets.ModelViewSet):
    serializer_class = TripSerializer
    permission_classes = [IsStaffLevel]

    def get_queryset(self):
        qs = Trip.objects.all().order_by('date', 'id')
        month = self.request.query_params.get('month')
        if month:
            try:
                parts = month.split('-')
                if len(parts) >= 2:
                    year, m = int(parts[0]), int(parts[1])
                    qs = qs.filter(date__year=year, date__month=m)
            except (ValueError, TypeError):
                pass
        return qs



