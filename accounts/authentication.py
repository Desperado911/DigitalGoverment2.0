from django.contrib.auth import get_user_model
from rest_framework.exceptions import AuthenticationFailed
from rest_framework_simplejwt.authentication import JWTAuthentication
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer, TokenRefreshSerializer
from rest_framework_simplejwt.settings import api_settings


def verify_session(user, token):
    # Старые токены без версии работают до первого отзыва входов пользователя.
    if not user or not user.is_active or token.get('auth_version', 0) != user.auth_version:
        raise AuthenticationFailed('Вход завершён администратором. Войдите заново.', code='session_revoked')


class VersionedJWTAuthentication(JWTAuthentication):
    def get_user(self, validated_token):
        user = super().get_user(validated_token)
        verify_session(user, validated_token)
        return user


class PersonalTokenObtainSerializer(TokenObtainPairSerializer):
    @classmethod
    def get_token(cls, user):
        token = super().get_token(user)
        token['auth_version'] = user.auth_version
        return token


class PersonalTokenRefreshSerializer(TokenRefreshSerializer):
    def validate(self, attrs):
        token = self.token_class(attrs['refresh'])
        user = get_user_model().objects.filter(**{
            api_settings.USER_ID_FIELD: token.get(api_settings.USER_ID_CLAIM),
        }).first()
        verify_session(user, token)
        return super().validate(attrs)
