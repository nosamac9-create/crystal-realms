"""Accounts for every user (class User): register, log in, log out, reset a
forgotten password and the profile (FR1.1 to FR1.5)."""

from datetime import UTC, datetime

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth import current_user
from app.database import get_db
from app.errors import Refused
from app.mailer import send_reset_link
from app.models import PlayerLearner, User
from app.password_reset import find_reset, new_reset_link
from app.records import player_record, user_record
from app.schemas import ChangePasswordBody, EmailBody, LoginBody, ProfileBody, RegisterBody, ResetPasswordBody
from app.security import create_token, hash_password, password_matches
from app.validation import character_problem, clean_email, email_problem, language_problem, new_password_problems, only_problems, password_problem

router = APIRouter(prefix="/accounts", tags=["Accounts"])

CONSENT_NEEDED = "Tick the box to agree before you create an account."


def find_by_email(db, email):
    return db.scalar(select(User).where(User.email == clean_email(email)))


def logged_in(user):
    return {"user": user_record(user), "token": create_token(user.user_id, user.role)}


def profile_record(db, user):
    """A player-learner's profile holds their choices; a staff member's is the User itself."""
    return player_record(db.get(PlayerLearner, user.user_id)) if user.role == "player" else user_record(user)


@router.post("/register")
def register(body: RegisterBody, db: Session = Depends(get_db)):
    """FR1.1: a player-learner makes their own account and is logged in straight away.
    NFR11: they must agree that their game activity is used to adapt their learning."""
    email_used = "This email is already registered. Log in instead." if find_by_email(db, body.email) else ""
    errors = only_problems({
        "name": "" if body.name.strip() else "Enter your name.",
        "email": email_problem(body.email) or email_used,
        "password": password_problem(body.password),
        "consent": "" if body.consent else CONSENT_NEEDED,
    })
    if errors:
        raise Refused(errors)
    user = User(name=body.name.strip(), email=clean_email(body.email), password_hash=hash_password(body.password), role="player")
    db.add(user)
    db.add(PlayerLearner(user=user, display_name=user.name.split()[0]))
    db.commit()
    return logged_in(user)


@router.post("/login")
def login(body: LoginBody, db: Session = Depends(get_db)):
    """FR1.2: after a wrong password the answer also offers a password reset."""
    errors = only_problems({"email": "" if body.email else "Enter your email address.", "password": "" if body.password else "Enter your password."})
    if errors:
        raise Refused(errors)
    user = find_by_email(db, body.email)
    if not user:
        raise Refused({"email": "No account uses this email. Check it or create an account."}, status=401)
    if not password_matches(body.password, user.password_hash):
        raise Refused({"password": "That password is not right."}, status=401, offerPasswordReset=True)
    if not user.is_active:
        raise Refused({"email": "This account has been disabled. Ask an Admin for help."}, status=403)
    return logged_in(user)


@router.post("/logout")
def logout(user: User = Depends(current_user)):
    """FR1.3: the browser throws its token away. The server keeps no session, so there is nothing to delete."""
    return {}


@router.get("/me")
def me(user: User = Depends(current_user)):
    return {"user": user_record(user)}


@router.post("/forgot-password")
def forgot_password(body: EmailBody, db: Session = Depends(get_db)):
    """FR1.4, part 1: the answer is the same whether the email has an account or not."""
    problem = email_problem(body.email)
    if problem:
        raise Refused({"email": problem})
    user = find_by_email(db, body.email)
    if user and user.is_active:
        link = new_reset_link(db, user)
        player = db.get(PlayerLearner, user.user_id)
        if not send_reset_link(user.email, link, user.name, player.language if player else "en"):
            # the link never left the server, so it is not kept
            db.rollback()
            raise Refused({"email": "We could not send the email right now. Please try again in a few minutes."}, status=502)
        db.commit()
    return {"sent": True}


@router.get("/reset-password/{token}")
def check_reset_link(token: str, db: Session = Depends(get_db)):
    """FR1.4, part 2: opening the link from the email."""
    reset = find_reset(db, token)
    if not reset:
        raise Refused({"link": "This reset link is not valid. It was already used or it has expired."})
    return {"email": reset.user.email}


@router.post("/reset-password")
def reset_password(body: ResetPasswordBody, db: Session = Depends(get_db)):
    """FR1.4, part 3: the new password, typed twice. A link works once."""
    reset = find_reset(db, body.token)
    if not reset:
        raise Refused({"link": "This reset link is not valid any more. Ask for a new one."})
    errors = only_problems(new_password_problems(body.password, body.repeat))
    if errors:
        raise Refused(errors)
    reset.user.password_hash = hash_password(body.password)
    reset.used_at = datetime.now(UTC)
    db.commit()
    return {"email": reset.user.email}


@router.get("/profile")
def get_profile(user: User = Depends(current_user), db: Session = Depends(get_db)):
    return {"user": profile_record(db, user)}


def change_staff(user, body):
    if not (body.name or "").strip():
        raise Refused({"name": "Enter your name."})
    user.name = body.name.strip()


def change_player(player, body):
    """Changes only the fields that were sent."""
    errors = only_problems({
        "displayName": "Display name cannot be empty." if body.display_name is not None and not body.display_name.strip() else "",
        "language": language_problem(body.language) if body.language is not None else "",
        "characterType": character_problem(body.character_type) if body.character_type is not None else "",
    })
    if errors:
        raise Refused(errors)
    if body.display_name is not None:
        player.display_name = body.display_name.strip()
    player.language = body.language or player.language
    player.character_type = body.character_type or player.character_type
    if body.look is not None:
        player.skin_tone, player.hair_style, player.hair_color = body.look.skin_tone, body.look.hair_style, body.look.hair_colour


@router.put("/profile")
def update_profile(body: ProfileBody, user: User = Depends(current_user), db: Session = Depends(get_db)):
    """FR1.5: staff send { name }. A player-learner sends any of { displayName, language, characterType, look }."""
    if user.role == "player":
        change_player(db.get(PlayerLearner, user.user_id), body)
    else:
        change_staff(user, body)
    db.commit()
    return {"user": profile_record(db, user)}


@router.post("/change-password")
def change_password(body: ChangePasswordBody, user: User = Depends(current_user), db: Session = Depends(get_db)):
    """The logged-in user changes their own password."""
    current = "" if password_matches(body.current, user.password_hash) else "That is not your current password."
    errors = only_problems({**new_password_problems(body.password, body.repeat), "current": current})
    if errors:
        raise Refused(errors)
    user.password_hash = hash_password(body.password)
    db.commit()
    return {"changed": True}
