from django.contrib import admin
from django.contrib.auth.admin import GroupAdmin as BaseGroupAdmin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin
from django.contrib.auth.models import Group, User
from django.utils import timezone
from rest_framework.authtoken.admin import TokenAdmin as BaseTokenAdmin
from rest_framework.authtoken.models import TokenProxy
from unfold.admin import ModelAdmin, TabularInline
from unfold.contrib.filters.admin import RangeDateFilter
from unfold.decorators import display
from unfold.forms import AdminPasswordChangeForm, UserChangeForm, UserCreationForm

from .models import Routine, Subtask, Task, TimeLog
from .services import seconds_of


def fmt_duration(sec):
    sec = int(sec or 0)
    if sec < 60:
        return f"{sec} dtk"
    m = round(sec / 60)
    return f"{m} mnt" if m < 60 else f"{m // 60} j {m % 60} m" if m % 60 else f"{m // 60} j"


STATUS_LABEL = {"Selesai": "success", "Berjalan": "info", "Lanjutan": "warning", "Terbuka": "primary", "Dilewati": "danger"}
WEEKDAY = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"]


admin.site.site_title = "Agenda Kerja"
admin.site.index_title = "Dashboard"

# ---------- auth: pakai form unfold agar seragam ----------
admin.site.unregister(User)
admin.site.unregister(Group)
admin.site.unregister(TokenProxy)


@admin.register(User)
class UserAdmin(BaseUserAdmin, ModelAdmin):
    form = UserChangeForm
    add_form = UserCreationForm
    change_password_form = AdminPasswordChangeForm
    list_display = ["user_display", "email", "is_staff", "is_active", "last_login"]

    @display(description="Pengguna", header=True)
    def user_display(self, obj):
        return [obj.get_full_name() or obj.username, obj.username]


@admin.register(Group)
class GroupAdmin(BaseGroupAdmin, ModelAdmin):
    pass


@admin.register(TokenProxy)
class TokenAdmin(BaseTokenAdmin, ModelAdmin):
    pass


# ---------- planner ----------
class SubtaskInline(TabularInline):
    model = Subtask
    extra = 0
    hide_title = True
    fields = ["title", "done", "position"]


class TimeLogInline(TabularInline):
    model = TimeLog
    extra = 0
    hide_title = True
    fields = ["started_at", "ended_at", "manual"]


@admin.register(Task)
class TaskAdmin(ModelAdmin):
    list_display = ["task_display", "date", "status_badge", "progress", "time_spent", "carry_over"]
    list_filter = [("date", RangeDateFilter), "done", "carry_over", "skipped", "user"]
    list_filter_submit = True
    search_fields = ["title", "user__username"]
    date_hierarchy = "date"
    list_select_related = ["user", "routine"]
    autocomplete_fields = ["routine"]
    inlines = [SubtaskInline, TimeLogInline]
    fieldsets = [
        (None, {"fields": ["user", "title", "date", "routine", "note"]}),
        ("Status", {"fields": ["done", "done_date", "carry_over", "skipped", "running_since"]}),
    ]

    def get_queryset(self, request):
        return super().get_queryset(request).prefetch_related("subtasks", "logs")

    @display(description="Tugas", header=True, ordering="title")
    def task_display(self, obj):
        sub = obj.user.username + (" · rutin" if obj.routine_id else "")
        return [obj.title, sub]

    @display(description="Status", label=STATUS_LABEL)
    def status_badge(self, obj):
        today = timezone.localdate()
        if obj.running_since:
            return "Berjalan"
        st = obj.status_on(today if obj.date <= today else obj.date, today)
        if st == "skipped":
            return "Dilewati"
        if obj.done:
            return "Selesai"
        return "Lanjutan" if obj.carry_over and not obj.routine_id and obj.date < today else "Terbuka"

    @display(description="Subtugas")
    def progress(self, obj):
        subs = list(obj.subtasks.all())
        return f"{sum(s.done for s in subs)}/{len(subs)}" if subs else "–"

    @display(description="Waktu")
    def time_spent(self, obj):
        return fmt_duration(seconds_of(obj))


@admin.register(Routine)
class RoutineAdmin(ModelAdmin):
    list_display = ["routine_display", "days", "start_date", "end_date", "active_badge"]
    list_filter = ["user"]
    search_fields = ["title", "user__username"]

    @display(description="Rutinitas", header=True, ordering="title")
    def routine_display(self, obj):
        return [obj.title, obj.user.username]

    @display(description="Hari")
    def days(self, obj):
        return ", ".join(WEEKDAY[d] for d in sorted(obj.weekdays or []))

    @display(description="Status", label={"Aktif": "success", "Berakhir": "danger"})
    def active_badge(self, obj):
        return "Berakhir" if obj.end_date and obj.end_date < timezone.localdate() else "Aktif"


@admin.register(Subtask)
class SubtaskAdmin(ModelAdmin):
    list_display = ["title", "task", "done"]
    list_filter = ["done"]
    search_fields = ["title", "task__title"]


@admin.register(TimeLog)
class TimeLogAdmin(ModelAdmin):
    list_display = ["task_display", "started_at", "ended_at", "duration", "kind"]
    list_filter = [("started_at", RangeDateFilter), "manual", "task__user"]
    list_filter_submit = True
    search_fields = ["task__title", "task__user__username"]
    list_select_related = ["task", "task__user"]
    date_hierarchy = "started_at"

    @display(description="Tugas", header=True)
    def task_display(self, obj):
        return [obj.task.title, obj.task.user.username]

    @display(description="Durasi")
    def duration(self, obj):
        return fmt_duration(obj.seconds)

    @display(description="Jenis", label={"Timer": "info", "Manual": "warning"})
    def kind(self, obj):
        return "Manual" if obj.manual else "Timer"
