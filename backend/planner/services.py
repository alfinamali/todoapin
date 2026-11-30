"""Logika agenda: tugas per hari, carry-over, rutinitas virtual, dan log waktu."""
import calendar
from collections import defaultdict
from datetime import date, datetime, time, timedelta

from django.db import IntegrityError, transaction
from django.db.models import Prefetch, Q
from django.utils import timezone

from .models import Routine, Subtask, Task, TimeLog

STATUS_RANK = {"open": 0, "carried": 1, "done": 2, "skipped": 3}


def local_day_bounds(day):
    tz = timezone.get_current_timezone()
    start = timezone.make_aware(datetime.combine(day, time.min), tz)
    return start, start + timedelta(days=1)


def _task_qs(user):
    return Task.objects.filter(user=user).prefetch_related(
        Prefetch("subtasks", queryset=Subtask.objects.order_by("position", "id")),
        Prefetch("logs", queryset=TimeLog.objects.order_by("started_at")),
    )


def tasks_overlapping(user, start, end, today):
    """Semua Task yang tampil di salah satu hari antara start..end (inklusif)."""
    carry = Q(routine__isnull=True, carry_over=True, date__lt=start) & (
        Q(done=False) | Q(done_date__gte=start)
    )
    qs = _task_qs(user).filter(Q(date__gte=start, date__lte=end) | carry)
    if start > today:  # tugas belum selesai tidak dibawa ke masa depan
        qs = qs.exclude(Q(done=False) & Q(date__lt=start))
    return list(qs)


def seconds_of(task, day=None, now=None):
    now = now or timezone.now()
    total = sum(l.seconds for l in task.logs.all() if day is None or l.day == day)
    if task.running_since:
        run_day = timezone.localtime(task.running_since).date()
        if day is None or day == run_day:
            total += int((now - task.running_since).total_seconds())
    return max(0, total)


def serialize_task(task, day, today, now=None):
    carried_from = task.date if (not task.routine_id and task.carry_over and day > task.date) else None
    return {
        "key": f"r{task.routine_id}-{task.date.isoformat()}" if task.routine_id else f"t{task.id}",
        "id": task.id,
        "virtual": False,
        "routine_id": task.routine_id,
        "title": task.title,
        "date": task.date.isoformat(),
        "status": task.status_on(day, today),
        "done": task.done,
        "done_date": task.done_date.isoformat() if task.done_date else None,
        "carry_over": task.carry_over,
        "carried_from": carried_from.isoformat() if carried_from else None,
        "day_number": (day - task.date).days + 1 if carried_from else None,
        "skipped": task.skipped,
        "running_since": task.running_since.isoformat() if task.running_since else None,
        "note": task.note,
        "subtasks": [{"id": s.id, "title": s.title, "done": s.done} for s in task.subtasks.all()],
        "logs": [
            {"id": l.id, "started_at": l.started_at.isoformat(), "ended_at": l.ended_at.isoformat(),
             "seconds": l.seconds, "manual": l.manual}
            for l in task.logs.all()
        ],
        "today_seconds": seconds_of(task, day, now),
        "total_seconds": seconds_of(task, None, now),
    }


def serialize_virtual(routine, day):
    return {
        "key": f"r{routine.id}-{day.isoformat()}",
        "id": None,
        "virtual": True,
        "routine_id": routine.id,
        "title": routine.title,
        "date": day.isoformat(),
        "status": "open",
        "done": False,
        "done_date": None,
        "carry_over": False,
        "carried_from": None,
        "day_number": None,
        "skipped": False,
        "running_since": None,
        "note": "",
        "subtasks": [{"id": None, "title": t, "done": False} for t in routine.subtask_template],
        "logs": [],
        "today_seconds": 0,
        "total_seconds": 0,
    }


def _items_for_day(day, tasks, routines, today):
    """Pilih item untuk satu hari dari daftar Task & Routine yang sudah dimuat."""
    items, instances = [], {}
    for t in tasks:
        if t.routine_id:
            if t.date == day:
                instances[t.routine_id] = t
            continue
        if t.date <= day <= t.end_date(today):
            items.append(("task", t))
    for r in routines:
        if not r.occurs_on(day):
            continue
        inst = instances.pop(r.id, None)
        items.append(("task", inst) if inst else ("virtual", r))
    items.extend(("task", t) for t in instances.values())  # rutinitas yg sudah dihapus/diubah
    return items


def agenda_for_day(user, day):
    today = timezone.localdate()
    now = timezone.now()
    tasks = tasks_overlapping(user, day, day, today)
    routines = list(Routine.objects.filter(user=user))
    out = []
    for kind, obj in _items_for_day(day, tasks, routines, today):
        out.append(serialize_task(obj, day, today, now) if kind == "task" else serialize_virtual(obj, day))
    out.sort(key=lambda i: (
        0 if i["running_since"] else 1,
        STATUS_RANK[i["status"]],
        0 if i["routine_id"] else 1,
        i["key"],
    ))
    active = [i for i in out if i["status"] != "skipped"]
    stats = {
        "total": len(active),
        "done": sum(1 for i in active if i["status"] == "done"),
        "open": sum(1 for i in active if i["status"] == "open"),
        "carried_in": sum(1 for i in active if i["carried_from"]),
        "seconds": sum(i["today_seconds"] for i in active),
    }
    return {"date": day.isoformat(), "today": today.isoformat(), "items": out, "stats": stats}


def calendar_month(user, year, month):
    today = timezone.localdate()
    first = date(year, month, 1)
    last = date(year, month, calendar.monthrange(year, month)[1])
    # grid kalender Senin-pertama, termasuk hari dari bulan sebelah
    start = first - timedelta(days=first.weekday())
    end = last + timedelta(days=6 - last.weekday())
    tasks = tasks_overlapping(user, start, end, today)
    routines = list(Routine.objects.filter(user=user))
    days = []
    d = start
    while d <= end:
        total = done = 0
        titles = []
        for kind, obj in _items_for_day(d, tasks, routines, today):
            status = obj.status_on(d, today) if kind == "task" else "open"
            if status == "skipped":
                continue
            total += 1
            done += status == "done"
            titles.append({"title": obj.title, "status": status, "routine": kind == "virtual" or bool(obj.routine_id)})
        days.append({
            "date": d.isoformat(), "in_month": d.month == month, "total": total, "done": done,
            "missed": d <= today and total > done, "items": titles,
        })
        d += timedelta(days=1)
    return {"month": f"{year:04d}-{month:02d}", "today": today.isoformat(), "days": days}


def sessions_between(user, start, end):
    """Sesi kerja (log + timer berjalan) dengan tanggal mulai start..end."""
    now = timezone.now()
    s, _ = local_day_bounds(start)
    _, e = local_day_bounds(end)
    out = []
    for l in TimeLog.objects.filter(task__user=user, started_at__gte=s, started_at__lt=e).select_related("task"):
        out.append({"id": l.id, "task_id": l.task_id, "title": l.task.title, "started_at": l.started_at.isoformat(),
                    "ended_at": l.ended_at.isoformat(), "seconds": l.seconds, "manual": l.manual,
                    "date": l.day.isoformat(), "running": False})
    for t in Task.objects.filter(user=user, running_since__gte=s, running_since__lt=e):
        out.append({"id": None, "task_id": t.id, "title": t.title, "started_at": t.running_since.isoformat(),
                    "ended_at": None, "seconds": int((now - t.running_since).total_seconds()), "manual": False,
                    "date": timezone.localtime(t.running_since).date().isoformat(), "running": True})
    out.sort(key=lambda x: x["started_at"])
    return out


def week_summary(user, day):
    monday = day - timedelta(days=day.weekday())
    sunday = monday + timedelta(days=6)
    sessions = sessions_between(user, monday, sunday)
    per_day = defaultdict(int)
    for x in sessions:
        per_day[x["date"]] += x["seconds"]
    days = [{"date": (monday + timedelta(days=i)).isoformat(),
             "seconds": per_day[(monday + timedelta(days=i)).isoformat()]} for i in range(7)]
    return {
        "start": monday.isoformat(), "end": sunday.isoformat(), "days": days,
        "week_seconds": sum(d["seconds"] for d in days),
        "sessions": [x for x in sessions if x["date"] == day.isoformat()],
    }


def instantiate_routine(routine, day):
    """Buat (atau ambil) Task nyata untuk kemunculan rutinitas di tanggal tsb."""
    existing = Task.objects.filter(routine=routine, date=day).first()
    if existing:
        return existing
    try:
        with transaction.atomic():
            task = Task.objects.create(user=routine.user, routine=routine, date=day, title=routine.title,
                                       carry_over=False)
            Subtask.objects.bulk_create(
                [Subtask(task=task, title=t, position=i) for i, t in enumerate(routine.subtask_template)]
            )
            return task
    except IntegrityError:
        return Task.objects.get(routine=routine, date=day)


def start_timer(task):
    now = timezone.now()
    for other in Task.objects.filter(user=task.user, running_since__isnull=False).exclude(pk=task.pk):
        other.stop_timer(now)
    if not task.running_since:
        task.running_since = now
        task.save(update_fields=["running_since"])


def toggle_done(task, day):
    today = timezone.localdate()
    if task.status_on(day, today) == "done":
        task.done, task.done_date = False, None
    else:
        task.done, task.done_date, task.skipped = True, min(day, today), False
        task.stop_timer()
    task.save()
