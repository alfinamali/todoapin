from django.conf import settings
from django.db import models
from django.utils import timezone

WORKDAYS = [0, 1, 2, 3, 4]  # Python weekday(): Senin=0 ... Minggu=6


class Routine(models.Model):
    """Tugas berulang, mis. tiap hari kerja. Kemunculannya per tanggal dibuat
    'virtual' dan baru disimpan sebagai Task saat pertama kali dikerjakan."""

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="routines", verbose_name="pengguna")
    title = models.CharField("judul", max_length=200)
    weekdays = models.JSONField("hari", default=list, help_text="Daftar weekday Python: Senin=0 … Minggu=6")
    start_date = models.DateField("mulai")
    end_date = models.DateField("berakhir", null=True, blank=True)
    subtask_template = models.JSONField("subtugas templat", default=list, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["created_at"]
        verbose_name = "rutinitas"
        verbose_name_plural = "rutinitas"

    def __str__(self):
        return self.title

    def occurs_on(self, day):
        if day < self.start_date:
            return False
        if self.end_date and day > self.end_date:
            return False
        return day.weekday() in (self.weekdays or [])


class Task(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="tasks", verbose_name="pengguna")
    title = models.CharField("judul", max_length=200)
    date = models.DateField("tanggal", help_text="Tanggal rencana awal")
    routine = models.ForeignKey(Routine, null=True, blank=True, on_delete=models.SET_NULL, related_name="instances",
                                verbose_name="rutinitas")
    carry_over = models.BooleanField("lanjut otomatis", default=True, help_text="Lanjut ke hari berikutnya bila belum selesai")
    done = models.BooleanField("selesai", default=False)
    done_date = models.DateField("tanggal selesai", null=True, blank=True)
    skipped = models.BooleanField("dilewati", default=False)
    running_since = models.DateTimeField("timer sejak", null=True, blank=True)
    note = models.TextField("catatan", blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["created_at"]
        verbose_name = "tugas"
        verbose_name_plural = "tugas"
        constraints = [
            models.UniqueConstraint(fields=["routine", "date"], name="unique_routine_instance_per_day"),
        ]

    def __str__(self):
        return f"{self.title} ({self.date})"

    # ---- carry-over ----
    def end_date(self, today=None):
        """Hari terakhir tugas ini tampil di agenda."""
        today = today or timezone.localdate()
        if self.routine_id or not self.carry_over:
            return self.date
        if self.done:
            return max(self.date, self.done_date or self.date)
        return max(self.date, today)

    def status_on(self, day, today=None):
        """open | done | carried (diteruskan ke hari berikutnya) | skipped"""
        if self.skipped:
            return "skipped"
        if day < self.end_date(today):
            return "carried"
        return "done" if self.done else "open"

    # ---- timer ----
    def stop_timer(self, now=None):
        if not self.running_since:
            return None
        now = now or timezone.now()
        log = None
        if (now - self.running_since).total_seconds() >= 1:
            log = TimeLog.objects.create(task=self, started_at=self.running_since, ended_at=now)
        self.running_since = None
        self.save(update_fields=["running_since"])
        return log


class Subtask(models.Model):
    task = models.ForeignKey(Task, on_delete=models.CASCADE, related_name="subtasks")
    title = models.CharField("judul", max_length=200)
    done = models.BooleanField("selesai", default=False)
    position = models.PositiveIntegerField("urutan", default=0)

    class Meta:
        ordering = ["position", "id"]
        verbose_name = "subtugas"
        verbose_name_plural = "subtugas"

    def __str__(self):
        return self.title


class TimeLog(models.Model):
    task = models.ForeignKey(Task, on_delete=models.CASCADE, related_name="logs")
    started_at = models.DateTimeField("mulai")
    ended_at = models.DateTimeField("selesai")
    manual = models.BooleanField(default=False)

    class Meta:
        ordering = ["started_at"]
        verbose_name = "sesi kerja"
        verbose_name_plural = "sesi kerja"

    def __str__(self):
        local = timezone.localtime(self.started_at)
        return f"{self.task.title} · {local:%d %b %H:%M}"

    @property
    def seconds(self):
        return max(0, int((self.ended_at - self.started_at).total_seconds()))

    @property
    def day(self):
        return timezone.localtime(self.started_at).date()
