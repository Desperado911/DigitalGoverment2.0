from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import transaction
from django.db.models import F
from rest_framework import mixins, serializers, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import BasePermission
from rest_framework.response import Response

from people.models import Person, Status, StatusHistory
from .models import User


STAFF_ROLES = [(value, label) for value, label in Status.choices if value != Status.RESIDENT]


def can_manage_users(user):
    return bool(user and user.is_authenticated and user.is_active and (
        user.is_superuser or user.can_manage_accounts
    ))


class CanManageUsers(BasePermission):
    def has_permission(self, request, view):
        return can_manage_users(request.user)


class AccountSerializer(serializers.ModelSerializer):
    full_name = serializers.CharField(max_length=255, write_only=True)
    role = serializers.ChoiceField(choices=STAFF_ROLES, write_only=True)
    password = serializers.CharField(write_only=True, required=False, trim_whitespace=False, min_length=12)
    last_login = serializers.DateTimeField(read_only=True)

    class Meta:
        model = User
        fields = ('id', 'username', 'full_name', 'role', 'password', 'is_active', 'can_accept_tasks', 'can_manage_accounts', 'is_superuser', 'last_login')
        read_only_fields = ('id', 'is_superuser')
        extra_kwargs = {'username': {'required': True}}

    def to_representation(self, instance):
        data = super().to_representation(instance)
        data['full_name'] = instance.person.full_name if instance.person_id else instance.get_full_name() or instance.username
        role = Status.ADMIN if instance.is_superuser else instance.person.current_status if instance.person_id else None
        data['role'] = role if role in dict(STAFF_ROLES) else None
        return data

    def validate(self, attrs):
        actor = self.context['request'].user
        if not actor.is_superuser and 'can_manage_accounts' in attrs:
            current = self.instance.can_manage_accounts if self.instance else False
            if attrs['can_manage_accounts'] != current:
                raise serializers.ValidationError('Право управления доступами выдаёт и снимает только владелец Desperado.')
        if self.instance:
            if self.instance.is_superuser and not actor.is_superuser:
                raise serializers.ValidationError('Технического администратора может изменять только суперадминистратор.')
            if self.instance.is_superuser and attrs.get('role', Status.ADMIN) != Status.ADMIN:
                raise serializers.ValidationError('У технического администратора роль администратора не меняется.')
            if self.instance.pk == actor.pk:
                current_role = Status.ADMIN if actor.is_superuser else actor.person.current_status
                if not attrs.get('is_active', True) or attrs.get('role', current_role) != current_role:
                    raise serializers.ValidationError('Нельзя отключить собственный аккаунт или изменить свою роль. Используйте другого администратора.')
        elif 'password' not in attrs:
            raise serializers.ValidationError({'password': 'Задайте пароль для нового сотрудника.'})
        if 'password' in attrs:
            candidate = User(username=attrs.get('username', getattr(self.instance, 'username', '')))
            try:
                validate_password(attrs['password'], user=candidate)
            except DjangoValidationError as error:
                raise serializers.ValidationError({'password': error.messages})
        return attrs

    @transaction.atomic
    def create(self, validated_data):
        name = validated_data.pop('full_name')
        role = validated_data.pop('role')
        password = validated_data.pop('password')
        person = Person.objects.create(full_name=name)
        StatusHistory.objects.create(person=person, status=role, assigned_by=self.context['request'].user)
        person.refresh_from_db()
        user = User(person=person, is_staff=True, **validated_data)
        user.set_password(password)
        user.save()
        return user

    @transaction.atomic
    def update(self, instance, validated_data):
        instance = User.objects.select_for_update().select_related('person').get(pk=instance.pk)
        name = validated_data.pop('full_name', None)
        role = validated_data.pop('role', None)
        password = validated_data.pop('password', None)
        if instance.person_id:
            person = instance.person
            if name is not None:
                person.full_name = name
                person.save(update_fields=['full_name'])
        elif name is not None or role is not None:
            person = Person.objects.create(full_name=name or instance.username)
            instance.person = person
        else:
            person = None
        if role and person.current_status != role:
            StatusHistory.objects.create(person=person, status=role, assigned_by=self.context['request'].user)
            person.refresh_from_db()
        for field, value in validated_data.items():
            setattr(instance, field, value)
        if password is not None:
            instance.set_password(password)
        instance.save()
        return instance


class AccountViewSet(mixins.ListModelMixin, mixins.CreateModelMixin, mixins.UpdateModelMixin, viewsets.GenericViewSet):
    permission_classes = [CanManageUsers]
    queryset = User.objects.select_related('person').order_by('-is_active', 'username')
    serializer_class = AccountSerializer
    http_method_names = ['get', 'post', 'patch', 'head', 'options']

    @action(detail=True, methods=['post'], url_path='revoke-sessions')
    def revoke_sessions(self, request, pk=None):
        user = self.get_object()
        if user.is_superuser and not request.user.is_superuser:
            raise serializers.ValidationError('Нельзя изменять входы технического администратора.')
        if user.pk == request.user.pk:
            raise serializers.ValidationError('Для своего аккаунта используйте обычный выход или смену пароля.')
        User.objects.filter(pk=user.pk).update(auth_version=F('auth_version') + 1)
        return Response({'detail': 'Все входы пользователя завершены. Для доступа потребуется войти заново.'})
