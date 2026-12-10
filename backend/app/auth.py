"""Who is calling: reads the login token and checks the user's role."""

import uuid

from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.database import get_db
from app.errors import Refused
from app.models import User
from app.security import read_token

bearer = HTTPBearer(auto_error=False)


def current_user(credentials: HTTPAuthorizationCredentials | None = Depends(bearer), db: Session = Depends(get_db)):
    """The logged-in user. A disabled account is refused even with a good token."""
    data = read_token(credentials.credentials) if credentials else None
    user = db.get(User, uuid.UUID(data["sub"])) if data else None
    if not user or not user.is_active:
        raise Refused({"session": "Log in again."}, status=401)
    return user


def require_role(*roles):
    def check(user: User = Depends(current_user)):
        if user.role not in roles:
            raise Refused({"role": "Your account is not allowed to do this."}, status=403)
        return user

    return check


current_player = require_role("player")
current_admin = require_role("admin")
current_instructor = require_role("instructor")
current_staff = require_role("admin", "instructor")
