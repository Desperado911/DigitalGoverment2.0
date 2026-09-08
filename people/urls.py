from rest_framework.routers import DefaultRouter

from .views import PersonViewSet, StatusHistoryViewSet

router = DefaultRouter()
router.register('persons', PersonViewSet, basename='person')
router.register('status-history', StatusHistoryViewSet, basename='status-history')

urlpatterns = router.urls
