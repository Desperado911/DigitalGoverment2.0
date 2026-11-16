"""Ручная недельная динамика и график трёх смен."""
import calendar
from datetime import date, timedelta
from django.db import transaction
from django.db.models import F, Q
from rest_framework import mixins, serializers, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.views import APIView
from access.permissions import IsStaffLevel
from .models import DutyDay, DutyException, ShiftMember, WeeklyDynamics


def default_shift(day):
    # Подтверждённый цикл: 14–15 ноября 2026 — первая, 16–17 — третья, 18–19 — вторая.
    return (1, 3, 2)[((day - date(2026, 11, 14)).days // 2) % 3]


class WeeklyDynamicsSerializer(serializers.ModelSerializer):
    week_end = serializers.SerializerMethodField()

    class Meta:
        model = WeeklyDynamics
        fields = ['id', 'resident', 'week_start', 'week_end', 'condition', 'call_report', 'note', 'updated_at']
        read_only_fields = ['id', 'week_end', 'updated_at']

    def get_week_end(self, obj):
        return (obj.week_start + timedelta(days=6)).isoformat()

    def validate_week_start(self, value):
        if value.weekday() != 0:
            raise serializers.ValidationError('Выберите понедельник — начало недели.')
        return value


class WeeklyQuerySerializer(serializers.Serializer):
    resident = serializers.IntegerField(required=False, min_value=1)
    start = serializers.DateField(required=False)
    end = serializers.DateField(required=False)

    def validate(self, attrs):
        if attrs.get('start') and attrs.get('end') and attrs['start'] > attrs['end']:
            raise serializers.ValidationError('Начало периода позже окончания.')
        return attrs


class WeeklyDynamicsViewSet(viewsets.ModelViewSet):
    serializer_class = WeeklyDynamicsSerializer
    permission_classes = [IsStaffLevel]
    queryset = WeeklyDynamics.objects.select_related('resident')

    def get_queryset(self):
        data = WeeklyQuerySerializer(data=self.request.query_params)
        data.is_valid(raise_exception=True)
        params = data.validated_data
        qs = super().get_queryset()
        if 'resident' in params:
            qs = qs.filter(resident_id=params['resident'])
        if 'start' in params:
            qs = qs.filter(week_start__gte=params['start'] - timedelta(days=6))
        if 'end' in params:
            qs = qs.filter(week_start__lte=params['end'])
        return qs


class ShiftMemberSerializer(serializers.ModelSerializer):
    allow_same_name = serializers.BooleanField(write_only=True, default=False)

    class Meta:
        model = ShiftMember
        fields = ['id', 'member_key', 'full_name', 'role', 'is_lead', 'shift', 'start_date', 'end_date', 'allow_same_name']
        read_only_fields = ['id', 'member_key', 'end_date']

    def create(self, validated_data):
        allow_same_name = validated_data.pop('allow_same_name', False)
        check_member_name(validated_data['full_name'], allow_same_name=allow_same_name)
        return super().create(validated_data)


class MemberRevisionSerializer(serializers.Serializer):
    effective_date = serializers.DateField()
    full_name = serializers.CharField(max_length=255)
    role = serializers.CharField(max_length=100)
    shift = serializers.ChoiceField(choices=ShiftMember.SHIFT_CHOICES)
    is_lead = serializers.BooleanField(required=False)
    allow_same_name = serializers.BooleanField(default=False, write_only=True)


def normalized_member_name(value):
    return ' '.join(value.casefold().replace('ё', 'е').split())


def check_member_name(name, member_key=None, allow_same_name=False):
    if allow_same_name:
        return
    candidates = ShiftMember.objects.all()
    if member_key is not None:
        candidates = candidates.exclude(member_key=member_key)
    if any(normalized_member_name(existing) == normalized_member_name(name)
           for existing in candidates.values_list('full_name', flat=True)):
        raise serializers.ValidationError({'full_name': 'Участник с таким именем уже есть. Отредактируйте или восстановите его. Если это другой человек, подтвердите совпадение имени.'})


class ShiftMemberViewSet(mixins.CreateModelMixin, mixins.ListModelMixin,
                         mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    queryset = ShiftMember.objects.all()
    serializer_class = ShiftMemberSerializer
    permission_classes = [IsStaffLevel]

    @action(detail=True, methods=['post'])
    def revise(self, request, pk=None):
        data = MemberRevisionSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        values = dict(data.validated_data)
        effective = values.pop('effective_date')
        with transaction.atomic():
            member = self.get_queryset().select_for_update().get(pk=self.get_object().pk)
            check_member_name(values['full_name'], member.member_key, values.pop('allow_same_name', False))
            values.setdefault('is_lead', member.is_lead)
            if effective < member.start_date or (member.end_date and effective > member.end_date):
                raise serializers.ValidationError('Дата изменения должна попадать в период участия.')
            if effective == member.start_date:
                for key, value in values.items():
                    setattr(member, key, value)
                member.save()
                revised = member
            else:
                revised = ShiftMember.objects.create(**values, member_key=member.member_key, start_date=effective, end_date=member.end_date)
                member.end_date = effective - timedelta(days=1)
                member.save(update_fields=['end_date'])
                DutyException.objects.filter(member=member, date__gte=effective).update(member=revised)
        return Response(ShiftMemberSerializer(revised).data)

    @action(detail=True, methods=['post'])
    def restore(self, request, pk=None):
        data = MemberRevisionSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        values = dict(data.validated_data)
        effective = values.pop('effective_date')
        with transaction.atomic():
            member = self.get_queryset().select_for_update().get(pk=self.get_object().pk)
            versions = ShiftMember.objects.select_for_update().filter(member_key=member.member_key).exclude(end_date__lt=F('start_date'))
            if versions.filter(Q(end_date__isnull=True) | Q(end_date__gte=effective)).exists():
                raise serializers.ValidationError('Участник уже состоит в смене или имеет запланированный перевод. Отредактируйте существующую запись.')
            check_member_name(values['full_name'], member.member_key, values.pop('allow_same_name', False))
            values.setdefault('is_lead', False)
            restored = ShiftMember.objects.create(**values, member_key=member.member_key, start_date=effective)
        return Response(ShiftMemberSerializer(restored).data)

    @action(detail=True, methods=['post'])
    def leave(self, request, pk=None):
        effective = serializers.DateField().run_validation(request.data.get('effective_date'))
        with transaction.atomic():
            member = self.get_queryset().select_for_update().get(pk=self.get_object().pk)
            if effective < member.start_date or (member.end_date and effective > member.end_date + timedelta(days=1)):
                raise serializers.ValidationError('Дата ухода должна попадать в период участия.')
            # end < start обозначает отмену участия, начавшегося в ту же дату.
            member.end_date = effective - timedelta(days=1)
            member.save(update_fields=['end_date'])
            # Уход отменяет и заранее запланированные версии/переводы этого человека.
            for future in ShiftMember.objects.select_for_update().filter(member_key=member.member_key, start_date__gt=effective):
                future.end_date = future.start_date - timedelta(days=1)
                future.save(update_fields=['end_date'])
            DutyException.objects.filter(member__member_key=member.member_key, date__gte=effective).delete()
        return Response(ShiftMemberSerializer(member).data)


class MonthQuerySerializer(serializers.Serializer):
    month = serializers.RegexField(r'^\d{4}-(0[1-9]|1[0-2])$')

    def validate_month(self, value):
        try:
            start = date.fromisoformat(value + '-01')
        except ValueError:
            raise serializers.ValidationError('Некорректный месяц.')
        if not 1900 <= start.year <= 9998:
            raise serializers.ValidationError('Допустимый год: 1900–9998.')
        return start


class MonthScheduleView(APIView):
    permission_classes = [IsStaffLevel]

    def get(self, request):
        data = MonthQuerySerializer(data=request.query_params)
        data.is_valid(raise_exception=True)
        start = data.validated_data['month']
        end = date(start.year, start.month, calendar.monthrange(start.year, start.month)[1])
        members = list(ShiftMember.objects.filter(start_date__lte=end).filter(Q(end_date__isnull=True) | Q(end_date__gte=start)).exclude(end_date__lt=F('start_date')).order_by('start_date', 'id'))
        saved = {d.date: d.shift for d in DutyDay.objects.filter(date__range=(start, end))}
        days = [start + timedelta(days=i) for i in range(end.day)]
        exceptions = DutyException.objects.filter(date__range=(start, end), member__in=members)
        # Одна строка на человека. Периоды нужны для выбора смены и исключений
        # в конкретный день, в том числе после перевода в середине месяца.
        grouped = {}
        for member in members:
            grouped.setdefault(member.member_key, []).append(member)
        rows = []
        for periods in grouped.values():
            latest = periods[-1]
            row = dict(ShiftMemberSerializer(latest).data)
            row['periods'] = ShiftMemberSerializer(periods, many=True).data
            rows.append(row)
        rows.sort(key=lambda row: (row['shift'], not row['is_lead'], min(period['id'] for period in row['periods'])))
        return Response({
            'month': start.strftime('%Y-%m'),
            'members': ShiftMemberSerializer(members, many=True).data,
            'rows': rows,
            'days': [{'date': d.isoformat(), 'shift': saved.get(d, default_shift(d)), 'saved': d in saved} for d in days],
            'exceptions': list(exceptions.values('date', 'member_id', 'on_duty')),
        })

    def post(self, request):
        data = MonthQuerySerializer(data=request.data)
        data.is_valid(raise_exception=True)
        start = data.validated_data['month']
        with transaction.atomic():
            for day in range(1, calendar.monthrange(start.year, start.month)[1] + 1):
                current = date(start.year, start.month, day)
                DutyDay.objects.get_or_create(date=current, defaults={'shift': default_shift(current)})
        return Response({'detail': 'График месяца сохранён. Ручные изменения сохранены.'})



class DutyDaySerializer(serializers.Serializer):
    date = serializers.DateField()
    shift = serializers.ChoiceField(choices=ShiftMember.SHIFT_CHOICES, allow_null=True)


class DutyDayView(APIView):
    permission_classes = [IsStaffLevel]

    def put(self, request):
        data = DutyDaySerializer(data=request.data)
        data.is_valid(raise_exception=True)
        values = data.validated_data
        DutyDay.objects.update_or_create(date=values['date'], defaults={'shift': values['shift']})
        return Response(values)


class DutyExceptionSerializer(serializers.Serializer):
    date = serializers.DateField()
    member = serializers.PrimaryKeyRelatedField(queryset=ShiftMember.objects.all())
    on_duty = serializers.BooleanField(allow_null=True)

    def validate(self, attrs):
        member, day = attrs['member'], attrs['date']
        if day < member.start_date or (member.end_date and day > member.end_date):
            raise serializers.ValidationError('Участник не состоит в смене в эту дату.')
        return attrs


class DutyExceptionView(APIView):
    permission_classes = [IsStaffLevel]

    def put(self, request):
        data = DutyExceptionSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        values = data.validated_data
        if values['on_duty'] is None:
            DutyException.objects.filter(date=values['date'], member=values['member']).delete()
        else:
            DutyException.objects.update_or_create(date=values['date'], member=values['member'], defaults={'on_duty': values['on_duty']})
        return Response({'detail': 'Исключение сохранено.'})
