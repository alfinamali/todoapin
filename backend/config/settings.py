"""Django settings untuk Agenda Kerja."""
import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent


def env_list(name, default=""):
    return [v.strip() for v in os.environ.get(name, default).split(",") if v.strip()]


SECRET_KEY = os.environ.get("DJANGO_SECRET_KEY", "dev-only-ganti-di-produksi")
DEBUG = os.environ.get("DJANGO_DEBUG", "1") == "1"
ALLOWED_HOSTS = env_list("DJANGO_ALLOWED_HOSTS", "localhost,127.0.0.1", "todoapin-production.up.railway.app")

INSTALLED_APPS = [
    "unfold",  # tema admin (harus sebelum django.contrib.admin)
    "unfold.contrib.filters",
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    "rest_framework",
    "rest_framework.authtoken",
    "corsheaders",
    "planner",
]

MIDDLEWARE = [
    "corsheaders.middleware.CorsMiddleware",
    "django.middleware.security.SecurityMiddleware",
    "whitenoise.middleware.WhiteNoiseMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

ROOT_URLCONF = "config.urls"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [BASE_DIR / "templates"],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]

WSGI_APPLICATION = "config.wsgi.application"

# SQLite untuk pengembangan. Untuk PostgreSQL, isi DATABASE_* di environment.
if os.environ.get("DB_ENGINE") == "postgres":
    DATABASES = {
        "default": {
            "ENGINE": "django.db.backends.postgresql",
            "NAME": os.environ.get("DB_NAME", "agenda"),
            "USER": os.environ.get("DB_USER", "postgres"),
            "PASSWORD": os.environ.get("DB_PASSWORD", ""),
            "HOST": os.environ.get("DB_HOST", "localhost"),
            "PORT": os.environ.get("DB_PORT", "5432"),
        }
    }
else:
    DATABASES = {
        "default": {
            "ENGINE": "django.db.backends.sqlite3",
            "NAME": BASE_DIR / "db.sqlite3",
        }
    }

AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator"},
]

LANGUAGE_CODE = "id"
TIME_ZONE = os.environ.get("DJANGO_TIME_ZONE", "Asia/Jakarta")
USE_I18N = True
USE_TZ = True

STATIC_URL = "static/"
STATIC_ROOT = BASE_DIR / "staticfiles"
STORAGES = {
    "default": {"BACKEND": "django.core.files.storage.FileSystemStorage"},
    "staticfiles": {"BACKEND": "whitenoise.storage.CompressedManifestStaticFilesStorage"},
}
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": [
        "rest_framework.authentication.TokenAuthentication",
        "rest_framework.authentication.SessionAuthentication",
    ],
    "DEFAULT_PERMISSION_CLASSES": ["rest_framework.permissions.IsAuthenticated"],
}

CSRF_TRUSTED_ORIGINS = env_list("CSRF_TRUSTED_ORIGINS", "http://localhost:8000,http://127.0.0.1:8000")
CORS_ALLOWED_ORIGINS = env_list("CORS_ALLOWED_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000")


# ---------------------------------------------------------------------------
# Tampilan Django admin (django-unfold) — biru pastel, sidebar ala HRIS
# ---------------------------------------------------------------------------
from django.templatetags.static import static  # noqa: E402
from django.urls import reverse_lazy  # noqa: E402

UNFOLD = {
    "SITE_TITLE": "Agenda Kerja",
    "SITE_HEADER": "Agenda Kerja",
    "SITE_SUBHEADER": "Tugas & Log Waktu",
    "SITE_SYMBOL": "event_note",
    "SITE_URL": os.environ.get("FRONTEND_URL", "http://localhost:3000"),
    "SHOW_HISTORY": True,
    "SHOW_VIEW_ON_SITE": False,
    "DASHBOARD_CALLBACK": "planner.dashboard.dashboard_callback",
    "STYLES": [lambda request: static("planner/admin.css")],
    "COLORS": {
        "primary": {
            "50": "#F2F6FE", "100": "#E4EDFC", "200": "#CCDCF9", "300": "#A9C3F4",
            "400": "#82A6EC", "500": "#6690E6", "600": "#4F80E1", "700": "#3F6BC9",
            "800": "#3558A3", "900": "#2F4C84", "950": "#1F3157",
        },
    },
    "SIDEBAR": {
        "show_search": True,
        "show_all_applications": False,
        "navigation": [
            {
                "items": [
                    {"title": "Dashboard", "icon": "space_dashboard", "link": reverse_lazy("admin:index")},
                ],
            },
            {
                "title": "Agenda",
                "separator": True,
                "collapsible": True,
                "items": [
                    {"title": "Tugas", "icon": "task_alt", "link": reverse_lazy("admin:planner_task_changelist"),
                     "badge": "planner.dashboard.badge_open_overdue"},
                    {"title": "Rutinitas", "icon": "repeat", "link": reverse_lazy("admin:planner_routine_changelist")},
                    {"title": "Subtugas", "icon": "checklist", "link": reverse_lazy("admin:planner_subtask_changelist")},
                ],
            },
            {
                "title": "Log Waktu",
                "separator": True,
                "collapsible": True,
                "items": [
                    {"title": "Sesi kerja", "icon": "timer", "link": reverse_lazy("admin:planner_timelog_changelist")},
                ],
            },
            {
                "title": "User Management",
                "separator": True,
                "collapsible": True,
                "items": [
                    {"title": "Pengguna", "icon": "person", "link": reverse_lazy("admin:auth_user_changelist")},
                    {"title": "Grup", "icon": "group", "link": reverse_lazy("admin:auth_group_changelist")},
                    {"title": "Token API", "icon": "key", "link": reverse_lazy("admin:authtoken_tokenproxy_changelist")},
                ],
            },
        ],
    },
}
