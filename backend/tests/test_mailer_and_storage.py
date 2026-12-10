import logging
import smtplib
from urllib.parse import unquote

from sqlalchemy import select

from app import config, mailer
from app.database import SessionLocal
from app.models import PasswordResetToken
from app.reset_email import reset_email
from app.routers import accounts
from app.storage import file_link as real_file_link

LINK = "http://localhost:5173/?reset-token=abc"


def parts(message):
    return message.get_body(("plain",)).get_content(), message.get_body(("html",)).get_content()


def test_reset_link_goes_to_the_log_without_smtp(monkeypatch, caplog):
    monkeypatch.setattr(config, "SMTP_HOST", "")
    with caplog.at_level(logging.INFO, logger="uvicorn.error"):
        assert mailer.send_reset_link("sam@uj.edu.sa", LINK)
    assert LINK in caplog.text


def test_reset_email_has_a_text_and_an_html_version():
    text, html = parts(reset_email("Sam", LINK, "en"))
    for body in (text, html):
        assert LINK in body and "Sam" in body and "30 minutes" in body and "ignore" in body
    assert "Reset password</a>" in html and "Crystal Realms" in html
    assert "مرحبًا" not in html


def test_reset_email_adds_arabic_for_an_arabic_player():
    message = reset_email("سارة", LINK, "ar")
    text, html = parts(message)
    assert "Reset password" in html and "إعادة تعيين كلمة المرور" in html and 'dir="rtl"' in html
    assert "30 minutes" in text and "30 دقيقة" in text
    assert "إعادة تعيين" in message["Subject"]


def test_names_are_escaped_in_the_html():
    _, html = parts(reset_email("<b>Sam</b>", LINK, "en"))
    assert "<b>Sam</b>" not in html and "&lt;b&gt;Sam&lt;/b&gt;" in html


class BrokenServer:
    def __init__(self, *args, **kwargs):
        raise smtplib.SMTPConnectError(421, "try later")


def test_a_failed_send_is_logged_not_raised(monkeypatch, caplog):
    monkeypatch.setattr(config, "SMTP_HOST", "smtp.example.com")
    monkeypatch.setattr(smtplib, "SMTP", BrokenServer)
    with caplog.at_level(logging.ERROR, logger="uvicorn.error"):
        assert mailer.send_reset_link("sam@uj.edu.sa", LINK, "Sam") is False
    assert "Could not send" in caplog.text


def test_forgot_password_shows_a_friendly_error_when_sending_fails(client, player, monkeypatch):
    monkeypatch.setattr(accounts, "send_reset_link", lambda email, link, name, language: False)
    answer = client.post("/accounts/forgot-password", json={"email": "sam@uj.edu.sa"})
    assert answer.status_code == 502 and "try again" in answer.json()["errors"]["email"]
    with SessionLocal() as db:
        assert db.scalar(select(PasswordResetToken)) is None


def test_reset_email_uses_the_players_language(client, player, monkeypatch):
    languages = []
    monkeypatch.setattr(accounts, "send_reset_link", lambda email, link, name, language: languages.append(language) or True)
    body = {"characterType": "female", "displayName": "Sara", "language": "ar", "majorId": "se"}
    client.post("/player/character", json=body, headers=player)
    client.post("/accounts/forgot-password", json={"email": "sam@uj.edu.sa"})
    assert languages == ["ar"]


def test_file_link_is_short_lived_and_keeps_the_file_name(monkeypatch):
    # made without calling the storage service, so made-up settings are enough
    monkeypatch.setattr(config, "S3_ENDPOINT", "https://storage.example.com/s3")
    monkeypatch.setattr(config, "S3_REGION", "eu-central-1")
    monkeypatch.setattr(config, "S3_ACCESS_KEY_ID", "test-key-id")
    monkeypatch.setattr(config, "S3_SECRET_ACCESS_KEY", "test-secret")
    monkeypatch.setattr(config, "S3_BUCKET", "course-materials")
    show = unquote(real_file_link("ds201/abc.pdf", "Week 1 slides.pdf"))
    save = unquote(real_file_link("ds201/abc.pdf", "Week 1 slides.pdf", download=True))
    assert show.startswith("https://storage.example.com/s3/course-materials/ds201/abc.pdf")
    assert "X-Amz-Expires=300" in show
    assert 'inline; filename="Week 1 slides.pdf"' in show and 'attachment; filename="Week 1 slides.pdf"' in save
