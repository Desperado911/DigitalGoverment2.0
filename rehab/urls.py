from rest_framework.routers import DefaultRouter

from .views import (
    AIDynamicsViewSet, JournalEntryViewSet, ResidentViewSet, TaskStatusHistoryViewSet,
    TaskViewSet,
)

router = DefaultRouter()
router.register('residents', ResidentViewSet, basename='resident')
router.register('tasks', TaskViewSet, basename='task')
router.register('journal-entries', JournalEntryViewSet, basename='journal-entry')
router.register('ai-dynamics', AIDynamicsViewSet, basename='ai-dynamics')
router.register('task-status-history', TaskStatusHistoryViewSet, basename='task-status-history')

urlpatterns = router.urls
