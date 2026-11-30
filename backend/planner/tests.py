from datetime import date, timedelta
from unittest import mock

from django.contrib.auth import get_user_model
from django.utils import timezone
from rest_framework.test import APITestCase

from .models import Routine, Task

TODAY = date(2026, 11, 25)  # Rabu


@mock.patch("django.utils.timezone.localdate", return_value=TODAY)
class AgendaTests(APITestCase):
    def setUp(self):
        self.user = get_user_model().objects.create_user("u", password="x" * 10)
        self.client.force_authenticate(self.user)

    def agenda(self, d):
        return self.client.get("/api/agenda/", {"date": d.isoformat()}).json()

    def test_carry_over_until_done(self, _):
        t = Task.objects.create(user=self.user, title="Laporan", date=TODAY - timedelta(days=2))
        items = self.agenda(TODAY)["items"]
        self.assertEqual(items[0]["carried_from"], (TODAY - timedelta(days=2)).isoformat())
        self.assertEqual(items[0]["day_number"], 3)
        self.assertEqual(self.agenda(TODAY - timedelta(days=1))["items"][0]["status"], "carried")
        self.assertEqual(self.agenda(TODAY + timedelta(days=1))["items"], [])  # tidak ke masa depan
        self.client.post(f"/api/tasks/{t.id}/toggle/", {"date": TODAY.isoformat()})
        self.assertEqual(self.agenda(TODAY)["items"][0]["status"], "done")
        self.assertEqual(self.agenda(TODAY + timedelta(days=1))["items"], [])

    def test_no_carry(self, _):
        Task.objects.create(user=self.user, title="Sekali", date=TODAY - timedelta(days=1), carry_over=False)
        self.assertEqual(self.agenda(TODAY)["items"], [])

    def test_routine_virtual_then_instantiate(self, _):
        r = Routine.objects.create(user=self.user, title="Stand-up", weekdays=[0, 1, 2, 3, 4],
                                   start_date=TODAY - timedelta(days=7), subtask_template=["a", "b"])
        items = self.agenda(TODAY)["items"]
        self.assertTrue(items[0]["virtual"])
        self.assertEqual(len(items[0]["subtasks"]), 2)
        self.assertEqual(self.agenda(date(2026, 11, 29))["items"], [])  # Minggu
        res = self.client.post(f"/api/routines/{r.id}/instantiate/", {"date": TODAY.isoformat()}).json()
        self.client.post(f"/api/routines/{r.id}/instantiate/", {"date": TODAY.isoformat()})
        self.assertEqual(Task.objects.filter(routine=r).count(), 1)
        items = self.agenda(TODAY)["items"]
        self.assertEqual(items[0]["id"], res["id"])
        self.assertFalse(items[0]["virtual"])

    def test_timer_and_manual_log(self, _):
        a = Task.objects.create(user=self.user, title="A", date=TODAY)
        b = Task.objects.create(user=self.user, title="B", date=TODAY)
        self.client.post(f"/api/tasks/{a.id}/start/")
        a.refresh_from_db()
        a.running_since -= timedelta(minutes=30)
        a.save()
        self.client.post(f"/api/tasks/{b.id}/start/")  # menghentikan A otomatis
        a.refresh_from_db()
        self.assertIsNone(a.running_since)
        self.assertEqual(a.logs.count(), 1)
        self.client.post(f"/api/tasks/{a.id}/logs/", {"minutes": 15})
        data = self.client.get(f"/api/tasks/{a.id}/").json()
        self.assertGreaterEqual(data["total_seconds"], 45 * 60)

    def test_calendar_and_isolation(self, _):
        Task.objects.create(user=self.user, title="A", date=TODAY)
        other = get_user_model().objects.create_user("v", password="x" * 10)
        o = Task.objects.create(user=other, title="Rahasia", date=TODAY)
        cal = self.client.get("/api/calendar/", {"month": "2026-11"}).json()
        day = next(d for d in cal["days"] if d["date"] == TODAY.isoformat())
        self.assertEqual(day["total"], 1)
        self.assertEqual(self.client.get(f"/api/tasks/{o.id}/").status_code, 404)
