"""The checks on account fields. The messages are shown under the fields on the screens."""

import re

EMAIL_SHAPE = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]+$")


def clean_email(email):
    return (email or "").strip().lower()


def email_problem(email):
    return "" if EMAIL_SHAPE.match((email or "").strip()) else "Enter a valid email address, like name@uj.edu.sa."


def password_problem(password):
    if len(password or "") < 8:
        return "Use at least 8 characters."
    # bcrypt cannot hash more than 72 bytes
    return "Use a shorter password (72 characters at most)." if len(password.encode()) > 72 else ""


def new_password_problems(password, repeat):
    """A new password and its repeat."""
    return {"password": password_problem(password), "repeat": "" if repeat == password else "The two passwords are not the same."}


def only_problems(checks):
    """Keeps only the fields that have a problem."""
    return {field: problem for field, problem in checks.items() if problem}


def language_problem(language):
    return "" if language in ("en", "ar") else "Choose English or Arabic."


def character_problem(character_type):
    return "" if character_type in ("male", "female") else "Choose a male or female character."
