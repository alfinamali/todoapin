from django.urls import include, path
from rest_framework.routers import DefaultRouter

from . import views

router = DefaultRouter()
router.register("tasks", views.TaskViewSet, basename="task")
router.register("subtasks", views.SubtaskViewSet, basename="subtask")
router.register("logs", views.TimeLogViewSet, basename="log")
router.register("routines", views.RoutineViewSet, basename="routine")

urlpatterns = [
    path("auth/login/", views.login),
    path("auth/register/", views.register),
    path("auth/logout/", views.logout),
    path("auth/me/", views.me),
    path("agenda/", views.agenda),
    path("calendar/", views.calendar_view),
    path("timelog/week/", views.timelog_week),
    path("timelog/", views.timelog_range),
    path("running/", views.running),
    path("", include(router.urls)),
]
