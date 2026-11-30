from django.contrib.auth import get_user_model
from rest_framework import serializers

from .models import Routine, Subtask, Task

User = get_user_model()


class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ["id", "username", "email", "first_name", "last_name"]


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=8)

    class Meta:
        model = User
        fields = ["username", "email", "first_name", "password"]

    def create(self, data):
        return User.objects.create_user(**data)


class TaskCreateSerializer(serializers.ModelSerializer):
    subtasks = serializers.ListField(child=serializers.CharField(max_length=200), required=False, write_only=True)

    class Meta:
        model = Task
        fields = ["id", "title", "date", "carry_over", "note", "subtasks"]

    def create(self, data):
        subs = data.pop("subtasks", [])
        task = Task.objects.create(user=self.context["request"].user, **data)
        Subtask.objects.bulk_create([Subtask(task=task, title=t, position=i) for i, t in enumerate(subs)])
        return task


class TaskUpdateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Task
        fields = ["title", "date", "carry_over", "note"]

    def validate(self, attrs):
        if self.instance and self.instance.routine_id and "date" in attrs and attrs["date"] != self.instance.date:
            raise serializers.ValidationError({"date": "Tugas rutin tidak bisa dipindah tanggal; gunakan Lewati."})
        return attrs

    def update(self, task, data):
        task = super().update(task, data)
        if task.done and task.done_date and task.done_date < task.date:
            task.done_date = task.date
            task.save(update_fields=["done_date"])
        return task


class SubtaskSerializer(serializers.ModelSerializer):
    class Meta:
        model = Subtask
        fields = ["id", "title", "done", "position"]


class RoutineSerializer(serializers.ModelSerializer):
    class Meta:
        model = Routine
        fields = ["id", "title", "weekdays", "start_date", "end_date", "subtask_template", "created_at"]
        read_only_fields = ["created_at"]

    def validate_weekdays(self, value):
        days = sorted({int(v) for v in value if str(v).isdigit() and 0 <= int(v) <= 6})
        if not days:
            raise serializers.ValidationError("Pilih minimal satu hari.")
        return days

    def validate_subtask_template(self, value):
        if not isinstance(value, list):
            raise serializers.ValidationError("Harus berupa daftar.")
        return [str(v)[:200] for v in value if str(v).strip()]


class ManualLogSerializer(serializers.Serializer):
    minutes = serializers.IntegerField(min_value=1, max_value=1440)
    date = serializers.DateField(required=False)
