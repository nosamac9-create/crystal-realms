"""The logged-in player-learner (class PlayerLearner): the first-login setup,
the language of hints and explanations (FR2.1, FR2.2) and a change of major."""

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth import current_player
from app.database import get_db
from app.errors import Refused
from app.models import Major, PlayerLearner, User
from app.records import player_record
from app.schemas import CharacterBody, LanguageBody, MajorBody
from app.validation import character_problem, language_problem, only_problems

router = APIRouter(prefix="/player", tags=["Player"])


def player_of(db, user):
    return db.get(PlayerLearner, user.user_id)


@router.get("")
def get_player(user: User = Depends(current_player), db: Session = Depends(get_db)):
    return {"player": player_record(player_of(db, user))}


@router.post("/character")
def choose_character(body: CharacterBody, user: User = Depends(current_player), db: Session = Depends(get_db)):
    """FR2.1: the first-login choices: character, display name, language and major."""
    major = db.scalar(select(Major).where(Major.code == body.major_id))
    errors = only_problems({
        "displayName": "" if body.display_name.strip() else "Choose a display name.",
        "characterType": character_problem(body.character_type),
        "language": language_problem(body.language),
        "majorId": "" if major else "Choose your major.",
    })
    if errors:
        raise Refused(errors)
    player = player_of(db, user)
    player.display_name, player.character_type, player.language = body.display_name.strip(), body.character_type, body.language
    player.major, player.first_login_done = major, True
    db.commit()
    return {"player": player_record(player)}


@router.put("/language")
def switch_language(body: LanguageBody, user: User = Depends(current_player), db: Session = Depends(get_db)):
    """FR2.2: English or Arabic for hints and explanations, at any time."""
    problem = language_problem(body.language)
    if problem:
        raise Refused({"language": problem})
    player = player_of(db, user)
    player.language = body.language
    db.commit()
    return {"player": player_record(player)}


@router.put("/major")
def change_major(body: MajorBody, user: User = Depends(current_player), db: Session = Depends(get_db)):
    """The player moves to another major, and so to another realm, from Edit profile."""
    major = db.scalar(select(Major).where(Major.code == body.major_id))
    if not major:
        raise Refused({"majorId": "Choose one of the six majors."})
    player = player_of(db, user)
    player.major = major
    db.commit()
    return {"player": player_record(player)}
