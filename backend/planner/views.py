from datetime import date, datetime, time, timedelta

from django.contrib.auth import authenticate
from django.db.models import Max
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import mixins, status, viewsets
from rest_framework.authtoken.models import Token
from rest_framework.decorators import action, api_view, permission_classes
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from . import services
from .models import Routine, Subtask, Task, TimeLog
from .serializers import (ManualLogSerializer, RegisterSerializer, RoutineSerializer, SubtaskSerializer,
                          TaskCreateSerializer, TaskUpdateSerializer, UserSerializer)


def parse_day(value, default=None):
    if not value:
        return default or timezone.localdate()
    try:
        return date.fromisoformat(value)
    except ValueError:
        raise ValidationError({"date": "Format tanggal harus YYYY-MM-DD."})


def task_payload(task, request, day=None):
    day = day or parse_day(request.data.get("date") or request.query_params.get("date"), task.date)
    task = services._task_qs(task.user).get(pk=task.pk)
    return services.serialize_task(task, day, timezone.localdate())


# ---------- auth ----------
@api_view(["POST"])
@permission_classes([AllowAny])
def login(request):
    user = authenticate(username=request.data.get("username"), password=request.data.get("password"))
    if not user:
        return Response({"detail": "Username atau password salah."}, status=status.HTTP_400_BAD_REQUEST)
    token, _ = Token.objects.get_or_create(user=user)
    return Response({"token": token.key, "user": UserSerializer(user).data})


@api_view(["POST"])
@permission_classes([AllowAny])
def register(request):
    ser = RegisterSerializer(data=request.data)
    ser.is_valid(raise_exception=True)
    user = ser.save()
    token, _ = Token.objects.get_or_create(user=user)
    return Response({"token": token.key, "user": UserSerializer(user).data}, status=status.HTTP_201_CREATED)


@api_view(["POST"])
def logout(request):
    Token.objects.filter(user=request.user).delete()
    return Response(status=status.HTTP_204_NO_CONTENT)


@api_view(["GET"])
def me(request):
    return Response(UserSerializer(request.user).data)


# ---------- agenda ----------
@api_view(["GET"])
def agenda(request):
    return Response(services.agenda_for_day(request.user, parse_day(request.query_params.get("date"))))


@api_view(["GET"])
def calendar_view(request):
    month = request.query_params.get("month") or timezone.localdate().strftime("%Y-%m")
    try:
        y, m = (int(x) for x in month.split("-"))
        date(y, m, 1)
    except ValueError:
        raise ValidationError({"month": "Format bulan harus YYYY-MM."})
    return Response(services.calendar_month(request.user, y, m))


@api_view(["GET"])
def timelog_week(request):
    return Response(services.week_summary(request.user, parse_day(request.query_params.get("date"))))


@api_view(["GET"])
def timelog_range(request):
    end = parse_day(request.query_params.get("end"))
    start = parse_day(request.query_params.get("start"), end - timedelta(days=6))
    if start > end:
        start, end = end, start
    if (end - start).days > 366:
        raise ValidationError({"start": "Rentang maksimal 1 tahun."})
    sessions = services.sessions_between(request.user, start, end)
    return Response({"start": start.isoformat(), "end": end.isoformat(), "sessions": sessions,
                     "total_seconds": sum(s["seconds"] for s in sessions)})


@api_view(["GET"])
def running(request):
    task = Task.objects.filter(user=request.user, running_since__isnull=False).first()
    if not task:
        return Response(None)
    return Response({"id": task.id, "title": task.title, "running_since": task.running_since.isoformat(),
                     "date": task.date.isoformat()})


# ---------- tasks ----------
class TaskViewSet(mixins.CreateModelMixin, mixins.RetrieveModelMixin, mixins.UpdateModelMixin,
                  mixins.DestroyModelMixin, viewsets.GenericViewSet):
    def get_queryset(self):
        return Task.objects.filter(user=self.request.user)

    def get_serializer_class(self):
        return TaskCreateSerializer if self.action == "create" else TaskUpdateSerializer

    def create(self, request, *args, **kwargs):
        ser = TaskCreateSerializer(data=request.data, context={"request": request})
        ser.is_valid(raise_exception=True)
        task = ser.save()
        return Response(task_payload(task, request, task.date), status=status.HTTP_201_CREATED)

    def retrieve(self, request, *args, **kwargs):
        return Response(task_payload(self.get_object(), request))

    def update(self, request, *args, **kwargs):
        task = self.get_object()
        ser = TaskUpdateSerializer(task, data=request.data, partial=True)
        ser.is_valid(raise_exception=True)
        ser.save()
        return Response(task_payload(task, request))

    @action(detail=True, methods=["post"])
    def toggle(self, request, pk=None):
        task = self.get_object()
        day = parse_day(request.data.get("date"), task.date)
        services.toggle_done(task, day)
        return Response(task_payload(task, request, day))

    @action(detail=True, methods=["post"])
    def start(self, request, pk=None):
        task = self.get_object()
        if task.skipped or task.done:
            task.skipped, task.done, task.done_date = False, False, None
            task.save()
        services.start_timer(task)
        return Response(task_payload(task, request))

    @action(detail=True, methods=["post"])
    def stop(self, request, pk=None):
        task = self.get_object()
        task.stop_timer()
        return Response(task_payload(task, request))

    @action(detail=True, methods=["post"])
    def skip(self, request, pk=None):
        task = self.get_object()
        task.skipped = not task.skipped
        task.save(update_fields=["skipped"])
        if task.skipped:
            task.stop_timer()
        return Response(task_payload(task, request))

    @action(detail=True, methods=["post"])
    def subtasks(self, request, pk=None):
        task = self.get_object()
        title = str(request.data.get("title", "")).strip()[:200]
        if not title:
            raise ValidationError({"title": "Judul subtugas wajib diisi."})
        pos = (task.subtasks.aggregate(m=Max("position"))["m"] or 0) + 1
        Subtask.objects.create(task=task, title=title, position=pos)
        return Response(task_payload(task, request), status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["post"])
    def logs(self, request, pk=None):
        task = self.get_object()
        ser = ManualLogSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        day = ser.validated_data.get("date") or timezone.localdate()
        if day == timezone.localdate():
            end = timezone.now()
        else:
            end = timezone.make_aware(datetime.combine(day, time(17, 0)))
        TimeLog.objects.create(task=task, started_at=end - timedelta(minutes=ser.validated_data["minutes"]),
                               ended_at=end, manual=True)
        return Response(task_payload(task, request), status=status.HTTP_201_CREATED)


class SubtaskViewSet(mixins.UpdateModelMixin, mixins.DestroyModelMixin, viewsets.GenericViewSet):
    serializer_class = SubtaskSerializer

    def get_queryset(self):
        return Subtask.objects.filter(task__user=self.request.user)


class TimeLogViewSet(mixins.DestroyModelMixin, viewsets.GenericViewSet):
    def get_queryset(self):
        return TimeLog.objects.filter(task__user=self.request.user)


# ---------- routines ----------
class RoutineViewSet(viewsets.ModelViewSet):
    serializer_class = RoutineSerializer

    def get_queryset(self):
        return Routine.objects.filter(user=self.request.user)

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)

    @action(detail=True, methods=["post"])
    def instantiate(self, request, pk=None):
        routine = self.get_object()
        day = parse_day(request.data.get("date"))
        task = services.instantiate_routine(routine, day)
        return Response(task_payload(task, request, day))

    @action(detail=True, methods=["post"])
    def end(self, request, pk=None):
        routine = self.get_object()
        routine.end_date = max(routine.start_date, timezone.localdate() - timedelta(days=1))
        routine.save(update_fields=["end_date"])
        return Response(RoutineSerializer(routine).data)

    @action(detail=True, methods=["post"])
    def resume(self, request, pk=None):
        routine = self.get_object()
        routine.end_date = None
        routine.save(update_fields=["end_date"])
        return Response(RoutineSerializer(routine).data)
