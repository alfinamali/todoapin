# Agenda Kerja

To-do list berbasis kalender. Fiturnya rutinitas harian (mis. tiap hari kerja), subtugas, tugas yang belum selesai otomatis lanjut ke hari berikutnya, dan log waktu pengerjaan per tugas.

- **Backend**: Django + Django REST Framework (token auth), folder `backend/`
- **Frontend**: Next.js (App Router, JavaScript) + Material UI, folder `frontend/`. Tampilan "planner meja": blok kalender biru pastel, slip log waktu lavender, dan lembar hari di kanan. Halaman: Agenda, Kalender, Log waktu.
- **Django admin**: tema [django-unfold](https://github.com/unfoldadmin/django-unfold) bernuansa biru pastel dengan sidebar berkelompok, pencarian, dan dashboard (kartu statistik, grafik jam kerja 7 hari, timer berjalan, sesi terbaru).

## Menjalankan dengan Docker (disarankan)

Butuh Docker + Docker Compose v2.

```bash
cp .env.example .env          # lalu ganti DJANGO_SECRET_KEY & password
docker compose up -d --build
```

| Layanan | Alamat |
|---|---|
| Aplikasi (Next.js) | http://localhost:3000 |
| API (Django + gunicorn) | http://localhost:8000/api |
| Django admin | http://localhost:8000/admin |
| PostgreSQL | container `db`, data di volume `pgdata` |

Saat backend start, `entrypoint.sh` menunggu database siap, menjalankan `migrate`, membuat superuser (jika `DJANGO_SUPERUSER_*` diisi), dan membuat user demo `demo / demo12345` (jika `SEED_DEMO=1`).

Perintah berguna:

```bash
docker compose logs -f backend
docker compose exec backend python manage.py test planner
docker compose exec backend python manage.py createsuperuser
docker compose down          # stop (data tetap ada)
docker compose down -v       # stop + hapus data database
```

**Mode pengembangan (hot reload):** kode di-mount ke container, backend memakai `runserver`, frontend memakai `next dev`. File ini mandiri dan tidak butuh `.env`.

```bash
docker compose -f compose.dev.yaml up -d --build
docker compose -f compose.dev.yaml logs -f       # pantau log
docker compose -f compose.dev.yaml down          # stop
```

Login demo `demo / demo12345`, admin `admin / admin12345`. PostgreSQL dev bisa diakses dari host di `localhost:5433`.

**Deploy ke server/domain:** `NEXT_PUBLIC_API_URL` ditanam ke frontend saat build, dan yang memakainya adalah browser pengguna. Jadi set `BACKEND_ORIGIN` (mis. `https://api.domainanda.com`), `FRONTEND_ORIGIN`, dan `DJANGO_ALLOWED_HOSTS` di `.env`, lalu build ulang dengan `docker compose up -d --build`.

## Menjalankan tanpa Docker

### 1. Backend (port 8000)

```bash
cd backend
python -m venv .venv && source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt
python manage.py migrate
python manage.py seed_demo        # opsional: user demo / demo12345 + data contoh
python manage.py createsuperuser  # opsional: akses /admin
python manage.py runserver
```

Uji: `python manage.py test planner`

### 2. Frontend (port 3000)

```bash
cd frontend
cp .env.local.example .env.local   # NEXT_PUBLIC_API_URL=http://localhost:8000/api
npm install
npm run dev
```

Buka http://localhost:3000, lalu masuk dengan `demo / demo12345` atau daftar akun baru.

## Cara kerja

| Konsep | Penjelasan |
|---|---|
| **Tugas** (`Task`) | Punya tanggal rencana. Jika `carry_over` aktif dan belum selesai, tugas tampil di setiap hari sampai hari ini dengan label "Lanjutan dari … · hari ke-N". Di hari-hari sebelumnya tugas tercatat sebagai *dilanjutkan*. |
| **Rutinitas** (`Routine`) | Templat berulang (hari dalam minggu + subtugas templat). Kemunculannya per tanggal bersifat *virtual*. Saat pertama kali dikerjakan (dicentang, timer, subtugas), backend membuat `Task` nyata lewat `POST /api/routines/{id}/instantiate/`. Rutinitas tidak di-carry-over. Gunakan "Lewati hari ini" untuk hari libur. |
| **Subtugas** (`Subtask`) | Checklist di dalam tugas. |
| **Log waktu** (`TimeLog`) | Dibuat saat timer dihentikan, atau lewat "Catat manual". Hanya satu timer yang bisa berjalan, dan memulai timer lain otomatis menghentikan yang lama. |

Hari dalam rutinitas memakai `weekday()` Python: Senin=0 … Minggu=6.

## Endpoint utama (`/api/`)

```
POST auth/login/ | auth/register/ | auth/logout/     GET auth/me/
GET  agenda/?date=YYYY-MM-DD          daftar item + statistik hari itu
GET  calendar/?month=YYYY-MM          ringkasan per hari (grid Senin-pertama)
GET  timelog/week/?date=              total per hari dalam minggu + sesi hari itu
GET  timelog/?start=&end=             sesi dalam rentang
GET  running/                         timer yang sedang berjalan
POST tasks/  PATCH|DELETE tasks/{id}/
POST tasks/{id}/toggle|start|stop|skip|subtasks|logs/
PATCH|DELETE subtasks/{id}/   DELETE logs/{id}/
CRUD routines/   POST routines/{id}/instantiate|end|resume/
```

## Struktur

```
backend/
  config/              settings (SQLite default; set DB_ENGINE=postgres untuk PostgreSQL)
  planner/models.py    Routine, Task, Subtask, TimeLog
  planner/services.py  logika agenda, carry-over, kalender, ringkasan waktu
  planner/views.py     API
  planner/tests.py
frontend/src/
  app/login            halaman masuk/daftar
  app/(admin)/         page.js (Agenda + Rutinitas), kalender/, log-waktu/
  components/          AppShell (header + navigasi), MiniCalendar, WeekLogCard, TaskItem, AddTaskForm, RoutinesSection
  lib/                 theme.js (palet biru pastel), api.js, auth.js, date.js
backend/templates/admin/index.html      dashboard admin
backend/planner/dashboard.py            data dashboard + badge sidebar
backend/planner/static/planner/admin.css  sentuhan warna admin
```

## Produksi

- Paling mudah lewat Docker (lihat di atas). Manual: backend set `DJANGO_SECRET_KEY`, `DJANGO_DEBUG=0`, `DJANGO_ALLOWED_HOSTS`, `CORS_ALLOWED_ORIGINS`, dan `DB_ENGINE=postgres` + `DB_*` (pasang `psycopg[binary]`).
- Frontend: set `NEXT_PUBLIC_API_URL` ke URL API, lalu `npm run build && npm start`.
- Zona waktu default `Asia/Jakarta` (ubah lewat `DJANGO_TIME_ZONE`).
# todoapin
