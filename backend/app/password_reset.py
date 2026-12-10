"""Password reset links (FR1.4). The link holds a random token; the database keeps only its hash."""

import hashlib
import secrets
from datetime import UTC, datetime, timedelta

from sqlalchemy import select

from app import config
from app.models import PasswordResetToken

LINK_MINUTES = 30


def hash_of(token):
    return hashlib.sha256(token.encode()).hexdigest()


def new_reset_link(db, user):
    """Saves a new token for the user and returns the link to email."""
    token = secrets.token_urlsafe(32)
    expires = datetime.now(UTC) + timedelta(minutes=LINK_MINUTES)
    db.add(PasswordResetToken(user=user, token_hash=hash_of(token), expires_at=expires))
    return f"{config.FRONTEND_URL}/?reset-token={token}"


def find_reset(db, token):
    """The saved token when the link is still good: not used and not expired."""
    query = select(PasswordResetToken).where(
        PasswordResetToken.token_hash == hash_of(token),
        PasswordResetToken.used_at.is_(None),
        PasswordResetToken.expires_at > datetime.now(UTC),
    )
    reset = db.scalar(query)
    return reset if reset and reset.user.is_active else None
