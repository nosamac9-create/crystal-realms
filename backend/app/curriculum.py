"""Finding and naming majors, courses, chapters and concepts by their short codes."""

import re
import uuid

from sqlalchemy import select

from app.errors import Refused
from app.models import Chapter, Concept, Course, Major


def find_major(db, major_id):
    major = db.scalar(select(Major).where(Major.code == major_id))
    if not major:
        raise Refused({"majorId": "This major does not exist any more."}, status=404)
    return major


def find_course(db, course_id):
    course = db.scalar(select(Course).where(Course.game_code == course_id))
    if not course:
        raise Refused({"courseId": "This course does not exist any more."}, status=404)
    return course


def find_chapter(db, course_id, chapter_id):
    """A chapter's code is only unique inside its course, so both are needed."""
    course = find_course(db, course_id)
    chapter = db.scalar(select(Chapter).where(Chapter.course_id == course.course_id, Chapter.code == chapter_id))
    if not chapter:
        raise Refused({"chapterId": "This chapter does not exist any more."}, status=404)
    return chapter


def find_concept(db, concept_id):
    concept = db.scalar(select(Concept).where(Concept.code == concept_id))
    if not concept:
        raise Refused({"conceptId": "This concept does not exist any more."}, status=404)
    return concept


def name_problem(name, sibling_names):
    """A name must be given and must differ from the others at the same level."""
    if not name:
        return "Enter a name."
    return "This name is already used here." if name.lower() in [other.lower() for other in sibling_names] else ""


def code_from(text):
    """'CCSW 201' becomes 'ccsw201'."""
    return re.sub(r"[^a-z0-9]", "", text.lower())


def free_code(wanted, taken):
    """The wanted code, or the first of wanted2, wanted3... that nobody uses."""
    code, number = wanted, 1
    while code in taken:
        number += 1
        code = f"{wanted}{number}"
    return code


def new_code(prefix):
    return f"{prefix}-{uuid.uuid4().hex[:8]}"


def depth(concept):
    """How many steps of prerequisites come before a concept."""
    return 1 + max([depth(needed) for needed in concept.prerequisites], default=-1)


def needs(concept, other):
    """True when the concept already needs the other one, directly or through other concepts."""
    return any(needed is other or needs(needed, other) for needed in concept.prerequisites)
