"""Shared test setup. The tests run on a throwaway SQLite file with fake file
storage, so they never touch the real database, the bucket or the mail server."""

import os
import tempfile

os.environ["JWT_SECRET"] = "test-secret-only-used-by-the-tests-0123456789"
os.environ["DATABASE_URL"] = f"sqlite:///{tempfile.mkdtemp()}/test.db"
os.environ["SMTP_HOST"] = ""
os.environ["FRONTEND_URL"] = "http://localhost:5173"

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import event

from app import storage
from app.database import SessionLocal, engine
from app.main import app
from app.models import Base, Major, User
from app.routers import accounts
from app.security import hash_password

assert engine.dialect.name == "sqlite", "tests must never run on the real database"

SMALL_PDF = b"%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n"
PASSWORD = "crystal123"


@event.listens_for(engine, "connect")
def turn_on_foreign_keys(connection, record):
    # SQLite only follows "on delete cascade" when asked to
    connection.execute("PRAGMA foreign_keys=ON")


# the same six majors (realms) that database/schema.sql adds
SIX_MAJORS = {
    "ai": "Artificial Intelligence", "cyber": "Cyber Security", "se": "Software Engineering",
    "cs": "Computer Science", "ds": "Data Science", "cne": "Computer and Network Engineering",
}


@pytest.fixture(autouse=True)
def empty_database():
    """A fresh copy of the tables for every test, in the throwaway SQLite file only."""
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    with SessionLocal() as db:
        db.add_all([Major(code=code, name=name) for code, name in SIX_MAJORS.items()])
        db.commit()


@pytest.fixture(autouse=True)
def stored_files(monkeypatch):
    """Stands in for the storage bucket: a dictionary of path -> bytes."""
    files = {}
    monkeypatch.setattr(storage, "save_pdf", lambda key, content: files.update({key: content}))
    monkeypatch.setattr(storage, "file_link", lambda key, name, download=False: f"https://storage.test/{key}?name={name}&download={download}")
    monkeypatch.setattr(storage, "delete_file", lambda key: files.pop(key, None))
    return files


@pytest.fixture
def sent_links(monkeypatch):
    """The password reset links the server would have emailed."""
    links = []

    def send(email, link, name, language):
        links.append(link)
        return True

    monkeypatch.setattr(accounts, "send_reset_link", send)
    return links


@pytest.fixture
def client():
    return TestClient(app)


def add_user(role, email, name="Test User"):
    with SessionLocal() as db:
        db.add(User(name=name, email=email, password_hash=hash_password(PASSWORD), role=role))
        db.commit()


def login(client, email, password=PASSWORD):
    """The header that sends this user's token with a request."""
    token = client.post("/accounts/login", json={"email": email, "password": password}).json()["token"]
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture
def admin(client):
    add_user("admin", "admin@uj.edu.sa", "Dr. Hana")
    return login(client, "admin@uj.edu.sa")


@pytest.fixture
def instructor(client):
    add_user("instructor", "instructor@uj.edu.sa", "Dr. Omar")
    return login(client, "instructor@uj.edu.sa")


@pytest.fixture
def player(client):
    answer = client.post("/accounts/register", json={"name": "Sam Alharbi", "email": "sam@uj.edu.sa", "password": PASSWORD, "consent": True})
    return {"Authorization": f"Bearer {answer.json()['token']}"}


@pytest.fixture
def course(client, admin):
    """A course with one chapter and two concepts. Returns their ids."""
    course_id = client.post("/admin/majors/se/courses", json={"code": "CCSW 201", "title": "Data Structures"}, headers=admin).json()["course"]["courseId"]
    chapter_id = client.post(f"/admin/courses/{course_id}/chapters", json={"title": "Stacks"}, headers=admin).json()["chapter"]["chapterId"]
    concepts = f"/admin/courses/{course_id}/chapters/{chapter_id}/concepts"
    push = client.post(concepts, json={"name": "Push"}, headers=admin).json()["concept"]["conceptId"]
    pop = client.post(concepts, json={"name": "Pop"}, headers=admin).json()["concept"]["conceptId"]
    return {"courseId": course_id, "chapterId": chapter_id, "push": push, "pop": pop}
