"""Admin: the course structure (FR15.1). Majors hold courses, courses hold
chapters and chapters hold concepts (classes Major, Course, Chapter, Concept)."""

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth import current_admin
from app.curriculum import code_from, find_chapter, find_concept, find_course, find_major, free_code, name_problem, needs, new_code
from app.database import get_db
from app.errors import Refused
from app.materials import delete_files
from app.models import Chapter, Concept, Course, CourseMaterial, Major
from app.records import chapter_record, concept_record, course_record, major_record
from app.schemas import CourseBody, NameBody, PrerequisiteBody, TitleBody
from app.validation import only_problems

router = APIRouter(prefix="/admin", tags=["Admin: course structure"], dependencies=[Depends(current_admin)])

DELETED = {"deleted": True}


@router.post("/majors")
def add_major(body: NameBody, db: Session = Depends(get_db)):
    name = body.name.strip()
    majors = db.scalars(select(Major)).all()
    problem = name_problem(name, [major.name for major in majors])
    if problem:
        raise Refused({"name": problem})
    major = Major(name=name, code=free_code(code_from(name) or "major", [other.code for other in majors]))
    db.add(major)
    db.commit()
    return {"major": major_record(major)}


@router.put("/majors/{major_id}")
def edit_major(major_id: str, body: NameBody, db: Session = Depends(get_db)):
    major = find_major(db, major_id)
    others = db.scalars(select(Major.name).where(Major.major_id != major.major_id)).all()
    problem = name_problem(body.name.strip(), others)
    if problem:
        raise Refused({"name": problem})
    major.name = body.name.strip()
    db.commit()
    return {"major": major_record(major)}


@router.delete("/majors/{major_id}")
def delete_major(major_id: str, db: Session = Depends(get_db)):
    """The database also deletes the major's courses and everything inside them."""
    major = find_major(db, major_id)
    own_courses = select(Course.course_id).where(Course.major_id == major.major_id)
    delete_files(db, CourseMaterial.course_id.in_(own_courses))
    db.delete(major)
    db.commit()
    return DELETED


def course_problems(code, title, major, others):
    """others: every course except the one being saved."""
    code_problem = "" if code else "Enter the course code, like CCSW 201."
    if code.lower() in [other.code.lower() for other in others]:
        code_problem = "Another course already has this code."
    same_major = [other.title for other in others if other.major_id == major.major_id]
    return only_problems({"code": code_problem, "title": name_problem(title, same_major)})


@router.post("/majors/{major_id}/courses")
def add_course(major_id: str, body: CourseBody, db: Session = Depends(get_db)):
    major = find_major(db, major_id)
    code, title = body.code.strip(), body.title.strip()
    courses = db.scalars(select(Course)).all()
    errors = course_problems(code, title, major, courses)
    if errors:
        raise Refused(errors)
    game_code = free_code(code_from(code), [other.game_code for other in courses])
    course = Course(major=major, code=code, title=title, game_code=game_code)
    db.add(course)
    db.commit()
    return {"course": course_record(course)}


@router.put("/courses/{course_id}")
def edit_course(course_id: str, body: CourseBody, db: Session = Depends(get_db)):
    course = find_course(db, course_id)
    code, title = body.code.strip(), body.title.strip()
    others = db.scalars(select(Course).where(Course.course_id != course.course_id)).all()
    errors = course_problems(code, title, course.major, others)
    if errors:
        raise Refused(errors)
    course.code, course.title = code, title
    db.commit()
    return {"course": course_record(course)}


@router.delete("/courses/{course_id}")
def delete_course(course_id: str, db: Session = Depends(get_db)):
    course = find_course(db, course_id)
    delete_files(db, CourseMaterial.course_id == course.course_id)
    db.delete(course)
    db.commit()
    return DELETED


def chapters_of(db, course):
    return db.scalars(select(Chapter).where(Chapter.course_id == course.course_id)).all()


@router.post("/courses/{course_id}/chapters")
def add_chapter(course_id: str, body: TitleBody, db: Session = Depends(get_db)):
    """A new chapter goes last and gets the next code: c1, c2, c3..."""
    course = find_course(db, course_id)
    title = body.title.strip()
    siblings = chapters_of(db, course)
    problem = name_problem(title, [chapter.title for chapter in siblings])
    if problem:
        raise Refused({"title": problem})
    last_number = max([int(chapter.code[1:]) for chapter in siblings if chapter.code[1:].isdigit()], default=0)
    last_order = max([chapter.chapter_order for chapter in siblings], default=0)
    chapter = Chapter(course=course, code=f"c{last_number + 1}", title=title, chapter_order=last_order + 1)
    db.add(chapter)
    db.commit()
    return {"chapter": chapter_record(chapter)}


@router.put("/courses/{course_id}/chapters/{chapter_id}")
def edit_chapter(course_id: str, chapter_id: str, body: TitleBody, db: Session = Depends(get_db)):
    chapter = find_chapter(db, course_id, chapter_id)
    others = [other.title for other in chapters_of(db, chapter.course) if other is not chapter]
    problem = name_problem(body.title.strip(), others)
    if problem:
        raise Refused({"title": problem})
    chapter.title = body.title.strip()
    db.commit()
    return {"chapter": chapter_record(chapter)}


@router.delete("/courses/{course_id}/chapters/{chapter_id}")
def delete_chapter(course_id: str, chapter_id: str, db: Session = Depends(get_db)):
    """The chapter's concepts go with it. Its material stays with the course."""
    db.delete(find_chapter(db, course_id, chapter_id))
    db.commit()
    return DELETED


@router.post("/courses/{course_id}/chapters/{chapter_id}/confirm-concept-map")
def confirm_concept_map(course_id: str, chapter_id: str, db: Session = Depends(get_db)):
    """The Admin checked the chapter's concept map, so its item bank can be generated."""
    chapter = find_chapter(db, course_id, chapter_id)
    chapter.concept_map_confirmed = True
    db.commit()
    return {"chapter": chapter_record(chapter)}


def concept_names(db, chapter, apart_from=None):
    concepts = db.scalars(select(Concept).where(Concept.chapter_id == chapter.chapter_id)).all()
    return [concept.name for concept in concepts if concept is not apart_from]


@router.post("/courses/{course_id}/chapters/{chapter_id}/concepts")
def add_concept(course_id: str, chapter_id: str, body: NameBody, db: Session = Depends(get_db)):
    chapter = find_chapter(db, course_id, chapter_id)
    name = body.name.strip()
    problem = name_problem(name, concept_names(db, chapter))
    if problem:
        raise Refused({"name": problem})
    concept = Concept(chapter=chapter, code=new_code("concept"), name=name, difficulty=1)
    db.add(concept)
    db.commit()
    return {"concept": concept_record(concept)}


@router.put("/concepts/{concept_id}")
def edit_concept(concept_id: str, body: NameBody, db: Session = Depends(get_db)):
    concept = find_concept(db, concept_id)
    problem = name_problem(body.name.strip(), concept_names(db, concept.chapter, apart_from=concept))
    if problem:
        raise Refused({"name": problem})
    concept.name = body.name.strip()
    db.commit()
    return {"concept": concept_record(concept)}


@router.delete("/concepts/{concept_id}")
def delete_concept(concept_id: str, db: Session = Depends(get_db)):
    db.delete(find_concept(db, concept_id))
    db.commit()
    return DELETED


@router.post("/concepts/{concept_id}/prerequisites")
def add_prerequisite(concept_id: str, body: PrerequisiteBody, db: Session = Depends(get_db)):
    """The concept-map arrow: the prerequisite must be learned before the concept."""
    concept, needed = find_concept(db, concept_id), find_concept(db, body.prerequisite_id)
    if concept is needed:
        raise Refused({"conceptId": "Pick two different concepts."})
    if needed in concept.prerequisites:
        raise Refused({"conceptId": "These two concepts are already linked."})
    if needs(needed, concept):
        raise Refused({"conceptId": "That link would make a loop: the first concept already needs the second."})
    concept.prerequisites.append(needed)
    db.commit()
    return {"concept": concept_record(concept)}
