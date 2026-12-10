"""What more than one role reads: the curriculum (every logged-in user, the
game world is built from it) and the list of course material (both staff roles)."""

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.auth import current_staff, current_user
from app.curriculum import depth
from app.database import get_db
from app.materials import list_materials
from app.models import Chapter, Concept, Course, Major
from app.records import chapter_record, concept_record, course_record, major_record, material_record

router = APIRouter(tags=["Course content"])


@router.get("/curriculum", dependencies=[Depends(current_user)])
def get_curriculum(db: Session = Depends(get_db)):
    """Everything at once: four lists, as the game and the portal tree need them."""
    majors = db.scalars(select(Major).order_by(Major.name)).all()
    courses = db.scalars(select(Course).order_by(Course.code).options(selectinload(Course.shared_majors))).all()
    chapters = db.scalars(select(Chapter).order_by(Chapter.chapter_order)).all()
    concepts = db.scalars(select(Concept).options(selectinload(Concept.prerequisites))).all()
    # concepts have no order of their own: prerequisites first, then by name
    concepts.sort(key=lambda concept: (depth(concept), concept.name.lower()))
    return {
        "majors": [major_record(major) for major in majors],
        "courses": [course_record(course) for course in courses],
        "chapters": [chapter_record(chapter) for chapter in chapters],
        "concepts": [concept_record(concept) for concept in concepts],
    }


@router.get("/materials", dependencies=[Depends(current_staff)])
def list_material(db: Session = Depends(get_db)):
    """Every file, newest first."""
    return [material_record(material) for material in list_materials(db)]
