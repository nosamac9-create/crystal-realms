from datetime import UTC, datetime, timedelta

import jwt

from app import config, security


def test_password_is_stored_as_a_hash():
    password_hash = security.hash_password("crystal123")
    assert password_hash != "crystal123"
    assert security.password_matches("crystal123", password_hash)


def test_wrong_password_does_not_match():
    password_hash = security.hash_password("crystal123")
    assert not security.password_matches("crystal124", password_hash)


def test_token_keeps_user_and_role():
    data = security.read_token(security.create_token(7, "admin"))
    assert data["sub"] == "7"
    assert data["role"] == "admin"


def test_changed_token_is_refused():
    token = security.create_token(7, "admin")
    assert security.read_token(token + "x") is None


def test_expired_token_is_refused():
    old = {"sub": "7", "role": "admin", "exp": datetime.now(UTC) - timedelta(minutes=1)}
    token = jwt.encode(old, config.JWT_SECRET, algorithm="HS256")
    assert security.read_token(token) is None
