import logging

from app import config, mailer
from app.storage import file_link as real_file_link


def test_reset_link_goes_to_the_log_without_smtp(monkeypatch, caplog):
    monkeypatch.setattr(config, "SMTP_HOST", "")
    with caplog.at_level(logging.INFO, logger="uvicorn.error"):
        mailer.send_reset_link("sam@uj.edu.sa", "http://localhost:5173/?reset-token=abc")
    assert "http://localhost:5173/?reset-token=abc" in caplog.text


def test_file_link_is_short_lived(monkeypatch):
    # made without calling the storage service, so made-up settings are enough
    monkeypatch.setattr(config, "S3_ENDPOINT", "https://storage.example.com/s3")
    monkeypatch.setattr(config, "S3_REGION", "eu-central-1")
    monkeypatch.setattr(config, "S3_ACCESS_KEY_ID", "test-key-id")
    monkeypatch.setattr(config, "S3_SECRET_ACCESS_KEY", "test-secret")
    monkeypatch.setattr(config, "S3_BUCKET", "course-materials")
    link = real_file_link("ds201/notes.pdf")
    assert link.startswith("https://storage.example.com/s3/course-materials/ds201/notes.pdf")
    assert "X-Amz-Expires=300" in link
