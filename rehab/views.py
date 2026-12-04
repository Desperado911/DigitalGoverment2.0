from django.db.models import Q
from django.utils import timezone
from django.shortcuts import get_object_or_404
from rest_framework import serializers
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

    @action(detail=False, methods=['get'], url_path='print-sheet')
    def print_sheet(self, request):
        resident_id = serializers.IntegerField(min_value=1).run_validation(request.query_params.get('resident'))
        resident = get_object_or_404(Resident.objects.select_related('person'), pk=resident_id)
        tasks = self.get_queryset().filter(resident=resident).prefetch_related('acceptance_records').order_by('issue_date', 'id')
        return Response({
            'resident_name': resident.person.full_name,
            'tasks': [{
                'id': task.pk,
                'title': task.title,
                'issue_date': task.issue_date,
                'records': TaskAcceptanceRecordSerializer(task.acceptance_records.all(), many=True).data,
            } for task in tasks],
        })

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

    @action(detail=False, methods=['get'])
    def duties(self, request):
        assignments = latest_duty_assignments(timezone.localdate())
        return Response(self.get_serializer(assignments, many=True).data)

    @action(detail=True, methods=['post'])
    def vacate(self, request, pk=None):
        assignment = self.get_object()
        if not assignment.vacated:
            today = timezone.localdate()
            assignment.date_removed = min(assignment.date_removed or today, today)
            assignment.vacated = True
            assignment.save(update_fields=['date_removed', 'vacated'])
        return Response(status=status.HTTP_204_NO_CONTENT)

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


# Alternative role names used in existing assignments.
DUTY_ROLE_ALIASES = {
    'начальникслужбыоздоровления': 'нсо',
    'кварц': 'кварцовщик',
    'массзат': 'масзат',
    'святлечек': 'светлячок',
    'шк': 'шефкухни',
    'шефповар': 'шефкухни',
    'хд': 'хозяиндома',
    'медик': 'айболит',
    'выдающийответственный': 'выдответ',
    'фотокорреспондент': 'фотокор',
    'человекогня': 'челогня',
    'мастерзатей': 'масзат',
    'хранительвремени': 'хрвр',
}


DUTY_ROLE_NAMES = {
    'президент': 'Президент',
    'нсо': 'Н.С.О',
    'шефкухни': 'Шеф Кухни',
    'хозяиндома': 'Хозяин Дома',
    'айболит': 'Айболит',
    'выдответ': 'Выд.Ответ.',
    'шрр': 'Ш.Р.Р.',
    'фотокор': 'Фотокор',
    'огородник': 'Огородник',
    'бпк': 'Б.П.К.',
    'челогня': 'Чел.огня',
    'чайханчик': 'Чайханчик',
    'дискомен': 'Дискомен',
    'физорг': 'Физорг',
    'масзат': 'Мас.зат.',
    'хрвр': 'Хр.вр.',
    'цветовод': 'Цветовод',
    'животновод': 'Животновод',
    'светлячок': 'Светлячок',
    'бухгалтер': 'Бухгалтер',
    'кварцовщик': 'Кварцовщик',
}


def latest_duty_assignments(today):
    latest_by_role = {}
    for assignment in ResidentFunction.objects.filter(
        date_received__lte=today,
    ).select_related('resident__person').order_by('-date_received', '-id'):
        if assignment.date_removed and assignment.date_removed < assignment.date_received:
            continue
        name = assignment.name.strip().lower()
        if name in ('', 'нет', '-', '—', 'none'):
            continue
        key = ''.join(char for char in name if not char.isspace() and char not in '._-')
        role = DUTY_ROLE_ALIASES.get(key, key)
        assignment.name = DUTY_ROLE_NAMES.get(role, assignment.name)
        latest_by_role.setdefault(role, assignment)

    return [a for a in latest_by_role.values() if not a.vacated and not a.resident.is_archived]


class DashboardSummaryView(APIView):
    permission_classes = [IsStaffLevel]

    def get(self, request):
        # Только НЕ архивные резиденты попадают в дашборд
        residents = Resident.objects.select_related('person').prefetch_related('tasks').filter(is_archived=False)
        result = []
        today = timezone.localdate()
        by_resident = {}
        for assignment in latest_duty_assignments(today):
            if assignment.date_removed is None or assignment.date_removed >= today:
                by_resident.setdefault(assignment.resident_id, []).append(assignment)

        for res in residents:
            tasks_list = list(res.tasks.all())
            tasks_list.sort(key=lambda t: (t.issue_date, t.id), reverse=True)
            latest_task = tasks_list[0] if tasks_list else None

            active_funcs = by_resident.get(res.id, [])[:2]

            func_name = None
            func_period = None
            if active_funcs:
                func_name = ", ".join(f.name for f in active_funcs)
                periods = []
                for f in active_funcs:
                    start_str = f.date_received.strftime('%Y-%m-%d')
                    end_str = f.date_removed.strftime('%Y-%m-%d') if f.date_removed else 'н.в.'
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



