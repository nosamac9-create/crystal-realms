"""The JSON bodies the API accepts. Empty or missing fields are checked in the routes,
so each one gets its own clear message."""

from pydantic import BaseModel, ConfigDict
from pydantic.alias_generators import to_camel


class Body(BaseModel):
    """JSON uses the class diagram's names (displayName); Python uses display_name."""

    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)


class RegisterBody(Body):
    name: str = ""
    email: str = ""
    password: str = ""
    consent: bool = False


class LoginBody(Body):
    email: str = ""
    password: str = ""


class EmailBody(Body):
    email: str = ""


class ResetPasswordBody(Body):
    token: str = ""
    password: str = ""
    repeat: str = ""


class ChangePasswordBody(Body):
    current: str = ""
    password: str = ""
    repeat: str = ""


class LookBody(Body):
    skin_tone: str | None = None
    hair_style: str | None = None
    hair_colour: str | None = None


class ProfileBody(Body):
    """Staff send name. A player-learner sends any of the other fields."""

    name: str | None = None
    display_name: str | None = None
    language: str | None = None
    character_type: str | None = None
    look: LookBody | None = None


class CharacterBody(Body):
    character_type: str = ""
    display_name: str = ""
    language: str = ""
    major_id: str = ""


class MajorBody(Body):
    major_id: str = ""


class LanguageBody(Body):
    language: str = ""


class AccountBody(Body):
    name: str = ""
    email: str = ""
    role: str = ""
    password: str = ""


class ActiveBody(Body):
    active: bool


class NameBody(Body):
    name: str = ""


class TitleBody(Body):
    title: str = ""


class CourseBody(Body):
    code: str = ""
    title: str = ""


class PrerequisiteBody(Body):
    prerequisite_id: str = ""


class CommentBody(Body):
    comment: str = ""
