"""Reads the settings from backend/.env."""

import os
from pathlib import Path

from dotenv import load_dotenv

load_dotenv(Path(__file__).resolve().parent.parent / ".env")


def setting(name, default=""):
    return os.environ.get(name, default).strip()


def database_url():
    # Supabase gives postgresql://, SQLAlchemy needs the driver name too
    url = setting("DATABASE_URL")
    if url.startswith("postgresql://"):
        url = url.replace("postgresql://", "postgresql+psycopg://", 1)
    return url


DATABASE_URL = database_url()
JWT_SECRET = setting("JWT_SECRET")

S3_ENDPOINT = setting("S3_ENDPOINT")
S3_REGION = setting("S3_REGION")
S3_ACCESS_KEY_ID = setting("S3_ACCESS_KEY_ID")
S3_SECRET_ACCESS_KEY = setting("S3_SECRET_ACCESS_KEY")
S3_BUCKET = setting("S3_BUCKET", "course-materials")

SMTP_HOST = setting("SMTP_HOST")
SMTP_PORT = int(setting("SMTP_PORT", "587"))
SMTP_USER = setting("SMTP_USER")
# Gmail shows an app password in groups of four letters; the spaces are not part of it
SMTP_PASSWORD = setting("SMTP_PASSWORD").replace(" ", "")
SMTP_FROM = setting("SMTP_FROM")

FRONTEND_URL = setting("FRONTEND_URL", "http://localhost:5173")

FIRST_ADMIN_NAME = setting("FIRST_ADMIN_NAME", "Admin")
FIRST_ADMIN_EMAIL = setting("FIRST_ADMIN_EMAIL")
FIRST_ADMIN_PASSWORD = setting("FIRST_ADMIN_PASSWORD")
