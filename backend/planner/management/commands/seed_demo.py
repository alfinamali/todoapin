from datetime import datetime, time, timedelta

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand
from django.utils import timezone

from planner.models import Routine, Subtask, Task, TimeLog


def prev_workday(d):
    d -= timedelta(days=1)
    while d.weekday() >= 5:
        d -= timedelta(days=1)
    return d


class Command(BaseCommand):
    help = "Buat user demo (demo / demo12345) beserta contoh tugas, rutinitas, dan log."

    def handle(self, *args, **opts):
        User = get_user_model()
        user, created = User.objects.get_or_create(username="demo", defaults={"first_name": "Demo"})
        if created:
            user.set_password("demo12345")
            user.save()
        if user.tasks.exists() or user.routines.exists():
            self.stdout.write("Data demo sudah ada.")
            return

        today = timezone.localdate()
        p1 = prev_workday(today)
        p2 = prev_workday(p1)
        at = lambda d, h, m: timezone.make_aware(datetime.combine(d, time(h, m)))

        Routine.objects.create(user=user, title="Cek email & Slack pagi", weekdays=[0, 1, 2, 3, 4], start_date=p2,
                               subtask_template=["Balas email penting", "Update status di Slack"])
        Routine.objects.create(user=user, title="Stand-up tim 09.30", weekdays=[0, 1, 2, 3, 4], start_date=p2)

        t = Task.objects.create(user=user, title="Siapkan laporan mingguan", date=p2, carry_over=True)
        Subtask.objects.bulk_create([
            Subtask(task=t, title="Tarik data penjualan", done=True, position=0),
            Subtask(task=t, title="Buat grafik", position=1),
            Subtask(task=t, title="Kirim ke atasan", position=2),
        ])
        TimeLog.objects.create(task=t, started_at=at(p2, 13, 10), ended_at=at(p2, 14, 40))
        TimeLog.objects.create(task=t, started_at=at(p1, 10, 0), ended_at=at(p1, 11, 5))

        Task.objects.create(user=user, title="Review PR modul pembayaran", date=today, carry_over=True)
        d = Task.objects.create(user=user, title="Perbarui dokumentasi API", date=p1, done=True, done_date=p1)
        TimeLog.objects.create(task=d, started_at=at(p1, 14, 0), ended_at=at(p1, 15, 20))
        self.stdout.write(self.style.SUCCESS("User demo dibuat: demo / demo12345"))
