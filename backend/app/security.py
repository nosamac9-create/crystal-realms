"""Password hashing (bcrypt) and login tokens (JWT)."""

from datetime import UTC, datetime, timedelta

import bcrypt
import jwt

from app import config

TOKEN_HOURS = 24

if not config.JWT_SECRET:
    raise RuntimeError("JWT_SECRET is missing. Copy backend/.env.example to backend/.env and fill it in.")


def hash_password(password):
    return bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()


def password_matches(password, password_hash):
    try:
        return bcrypt.checkpw(password.encode(), password_hash.encode())
    except ValueError:
        # bcrypt refuses passwords longer than 72 bytes
        return False


def create_token(user_id, role):
    expires = datetime.now(UTC) + timedelta(hours=TOKEN_HOURS)
    data = {"sub": str(user_id), "role": role, "exp": expires}
    return jwt.encode(data, config.JWT_SECRET, algorithm="HS256")


def read_token(token):
    """The data inside a token, or None when it is wrong or expired."""
    try:
        return jwt.decode(token, config.JWT_SECRET, algorithms=["HS256"])
    except jwt.InvalidTokenError:
        return None
