"""What more than one role reads: the curriculum (every logged-in user, the
game world is built from it), and the course material and its files (both staff roles).
Both staff roles can also delete material: an Admin any file, an Instructor only their own."""

import uuid

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app import storage
from app.auth import current_staff, current_user
from app.errors import Refused
from app.curriculum import depth
from app.database import get_db
from app.materials import delete_material, find_material, list_materials
from app.models import Chapter, Concept, Course, Major, User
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


@router.get("/materials/{material_id}/link", dependencies=[Depends(current_staff)])
def open_material(material_id: uuid.UUID, db: Session = Depends(get_db)):
    """FR15.4: two short-lived links to the PDF, one to show it and one to save it under its own name."""
    material = find_material(db, material_id)
    return {
        "fileUrl": storage.file_link(material.file_url, material.file_name),
        "downloadUrl": storage.file_link(material.file_url, material.file_name, download=True),
    }


@router.delete("/materials/{material_id}")
def delete_one_material(material_id: uuid.UUID, user: User = Depends(current_staff), db: Session = Depends(get_db)):
    """Removes the file from storage and from the database."""
    material = find_material(db, material_id)
    if user.role == "instructor" and material.uploaded_by != user.user_id:
        raise Refused({"materialId": "You can delete only files you uploaded yourself."}, status=403)
    delete_material(db, material)
    return {"deleted": True}
