"""Data untuk halaman Dashboard Django admin (django-unfold)."""
import json
from collections import defaultdict
from datetime import timedelta

from django.contrib.auth import get_user_model
from django.db.models import Q
from django.urls import reverse
from django.utils import timezone

from . import services
from .admin import WEEKDAY, fmt_duration
from .models import Routine, Task, TimeLog


def _overdue_qs():
    today = timezone.localdate()
    return Task.objects.filter(routine__isnull=True, carry_over=True, done=False, skipped=False, date__lt=today)


def badge_open_overdue(request):
    n = _overdue_qs().count()
    return n or None


def dashboard_callback(request, context):
    today = timezone.localdate()
    now = timezone.now()
    User = get_user_model()

    # Statistik hari ini — memakai logika agenda yang sama dengan aplikasi
    users = User.objects.filter(is_active=True).filter(
        Q(tasks__isnull=False) | Q(routines__isnull=False)).distinct()[:300]
    totals = defaultdict(int)
    for u in users:
        for k, v in services.agenda_for_day(u, today)["stats"].items():
            totals[k] += v

    running = list(Task.objects.filter(running_since__isnull=False).select_related("user").order_by("running_since"))
    overdue = _overdue_qs().count()

    # 7 hari terakhir: jam dari timer vs catatan manual
    start = today - timedelta(days=6)
    s, _ = services.local_day_bounds(start)
    per_day = {(start + timedelta(days=i)): {"timer": 0, "manual": 0} for i in range(7)}
    for log in TimeLog.objects.filter(started_at__gte=s):
        d = log.day
        if d in per_day:
            per_day[d]["manual" if log.manual else "timer"] += log.seconds
    labels = [f"{WEEKDAY[d.weekday()]} {d.day}" for d in per_day]
    chart = {
        "labels": labels,
        "datasets": [
            {"label": "Timer (jam)", "data": [round(v["timer"] / 3600, 2) for v in per_day.values()],
             "backgroundColor": "var(--color-primary-500)"},
            {"label": "Manual (jam)", "data": [round(v["manual"] / 3600, 2) for v in per_day.values()],
             "backgroundColor": "var(--color-primary-200)"},
        ],
    }
    week_seconds = sum(v["timer"] + v["manual"] for v in per_day.values())

    logs = TimeLog.objects.select_related("task", "task__user").order_by("-started_at")[:10]
    recent = {
        "headers": ["Waktu", "Pengguna", "Tugas", "Durasi", "Jenis"],
        "rows": [[timezone.localtime(l.started_at).strftime("%d %b %H:%M"), l.task.user.username, l.task.title,
                  fmt_duration(l.seconds), "Manual" if l.manual else "Timer"] for l in logs],
    }

    pct = round(totals["done"] / totals["total"] * 100) if totals["total"] else 0
    context.update({
        "today": today,
        "kpi": [
            {"label": "Pengguna aktif", "value": users.count(), "tone": "blue"},
            {"label": "Tugas hari ini", "value": totals["total"], "tone": "sky"},
            {"label": "Selesai", "value": totals["done"], "tone": "mint"},
            {"label": "Lanjutan dari hari lalu", "value": totals["carried_in"], "tone": "peach"},
            {"label": "Timer berjalan", "value": len(running), "tone": "lavender"},
            {"label": "Waktu tercatat hari ini", "value": fmt_duration(totals["seconds"]), "tone": "rose"},
        ],
        "progress_pct": pct,
        "overdue": overdue,
        "overdue_url": reverse("admin:planner_task_changelist") + f"?done__exact=0&carry_over__exact=1&date__lt={today}",
        "routine_count": Routine.objects.filter(Q(end_date__isnull=True) | Q(end_date__gte=today)).count(),
        "running": [{"title": t.title, "user": t.user.username,
                     "since": timezone.localtime(t.running_since).strftime("%H:%M"),
                     "elapsed": fmt_duration((now - t.running_since).total_seconds()),
                     "url": reverse("admin:planner_task_change", args=[t.id])} for t in running],
        "chart_data": json.dumps(chart),
        "chart_options": json.dumps({
            "responsive": True, "maintainAspectRatio": False,
            "plugins": {"legend": {"display": True, "position": "bottom", "align": "start",
                                   "labels": {"boxWidth": 10, "boxHeight": 10}}},
            "scales": {"x": {"stacked": True, "grid": {"display": False}, "border": {"display": False}},
                       "y": {"stacked": True, "beginAtZero": True, "border": {"display": False},
                             "grid": {"color": "rgba(148,163,184,.18)"}}},
            "datasets": {"bar": {"maxBarThickness": 40, "borderRadius": 4}},
        }),
        "week_total": fmt_duration(week_seconds),
        "recent_table": recent,
    })
    return context
