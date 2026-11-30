#!/bin/sh
set -e

export DJANGO_SETTINGS_MODULE="${DJANGO_SETTINGS_MODULE:-config.settings}"

# Tunggu database siap (maks ~60 detik)
python - <<'PY'
import sys, time
import django
from django.db import connection
from django.db.utils import OperationalError

django.setup()
for i in range(30):
    try:
        connection.ensure_connection()
        sys.exit(0)
    except OperationalError:
        print("Menunggu database…", flush=True)
        time.sleep(2)
print("Database tidak bisa dihubungi.", file=sys.stderr)
sys.exit(1)
PY

python manage.py migrate --noinput

# Superuser untuk /admin (opsional, hanya dibuat bila belum ada)
if [ -n "$DJANGO_SUPERUSER_USERNAME" ] && [ -n "$DJANGO_SUPERUSER_PASSWORD" ]; then
  python manage.py createsuperuser --noinput 2>/dev/null || true
fi

# Data contoh: user demo / demo12345 (opsional)
if [ "$SEED_DEMO" = "1" ]; then
  python manage.py seed_demo
fi

exec "$@"
