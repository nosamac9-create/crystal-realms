"""Puts the starting data in the database: the first Admin and the sample curriculum.

Run it with: uv run python seed.py
It only adds rows. It never creates or changes a table, and running it again
skips what is already there.
"""

from sqlalchemy import select

from app import config
from app.database import SessionLocal
from app.models import Chapter, Concept, Course, Major, User
from app.security import hash_password
from seed_curriculum import CONFIRMED_CHAPTERS, COURSES, chapters_of


def seed_admin(db):
    email = config.FIRST_ADMIN_EMAIL.lower()
    if not email or not config.FIRST_ADMIN_PASSWORD:
        print("First Admin skipped: set FIRST_ADMIN_EMAIL and FIRST_ADMIN_PASSWORD in .env.")
        return
    if db.scalar(select(User).where(User.email == email)):
        print("First Admin is already there.")
        return
    password_hash = hash_password(config.FIRST_ADMIN_PASSWORD)
    db.add(User(name=config.FIRST_ADMIN_NAME, email=email, password_hash=password_hash, role="admin"))
    print("First Admin created.")


def difficulty_of(prerequisites):
    # a first guess until the Mission Generation Agent rates each concept
    return min(3, 1 + len(prerequisites))


def add_chapters(db, course):
    """Adds the course's chapters and concepts, then links the prerequisites."""
    concepts, needs = {}, {}
    confirmed = CONFIRMED_CHAPTERS.get(course.game_code, [])
    for index, (title, concept_list) in enumerate(chapters_of(course.game_code)):
        code = f"c{index + 1}"
        chapter = Chapter(course=course, code=code, title=title, chapter_order=index + 1, concept_map_confirmed=code in confirmed)
        db.add(chapter)
        for concept_code, name, prerequisites in concept_list:
            concepts[concept_code] = Concept(chapter=chapter, code=concept_code, name=name, difficulty=difficulty_of(prerequisites))
            needs[concept_code] = prerequisites
            db.add(concepts[concept_code])
    for concept_code, prerequisites in needs.items():
        concepts[concept_code].prerequisites = [concepts[code] for code in prerequisites]


def seed_courses(db):
    majors = {major.code: major for major in db.scalars(select(Major))}
    for game_code, code, title, home, shared in COURSES:
        if db.scalar(select(Course).where(Course.game_code == game_code)):
            continue
        course = Course(major=majors[home], code=code, title=title, game_code=game_code)
        course.shared_majors = [majors[major_code] for major_code in shared]
        db.add(course)
        add_chapters(db, course)
        print(f"Added {code} {title}.")


def main():
    with SessionLocal() as db:
        seed_admin(db)
        seed_courses(db)
        db.commit()
    print("Seed finished.")


if __name__ == "__main__":
    main()
