from django.urls import path
from rest_framework.routers import DefaultRouter

from .views import MeView
from .access_management import AccountViewSet

router = DefaultRouter()
router.register('accounts', AccountViewSet, basename='account')

urlpatterns = [
    path('me/', MeView.as_view(), name='me'),
] + router.urls
