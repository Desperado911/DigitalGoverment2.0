from django.urls import path
from rest_framework.routers import DefaultRouter

from .views import (
    AIDynamicsViewSet, DashboardSummaryView, JournalEntryViewSet, LectureViewSet, ResidentFunctionViewSet,
    ResidentViewSet, TaskAcceptanceRecordViewSet, TaskStatusHistoryViewSet, TaskViewSet,
    TechNoteViewSet, TripViewSet,
)

router = DefaultRouter()
router.register('residents', ResidentViewSet, basename='resident')
router.register('tasks', TaskViewSet, basename='task')
router.register('task-acceptance-records', TaskAcceptanceRecordViewSet, basename='task-acceptance-record')
router.register('journal-entries', JournalEntryViewSet, basename='journal-entry')
router.register('ai-dynamics', AIDynamicsViewSet, basename='ai-dynamics')
router.register('task-status-history', TaskStatusHistoryViewSet, basename='task-status-history')
router.register('tech-notes', TechNoteViewSet, basename='tech-note')
router.register('resident-functions', ResidentFunctionViewSet, basename='resident-function')
router.register('lectures', LectureViewSet, basename='lecture')
router.register('trips', TripViewSet, basename='trip')

urlpatterns = router.urls + [
    path('dashboard-summary/', DashboardSummaryView.as_view(), name='dashboard-summary'),
]
