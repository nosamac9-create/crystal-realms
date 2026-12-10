"""Instructor (class Instructor): review the uploaded material (FR15.4),
approve it (FR15.5), reject it with a comment (FR15.6) and add their own (FR15.7)."""

import uuid
from datetime import UTC, datetime

from fastapi import APIRouter, Depends, File, Form, UploadFile
from sqlalchemy.orm import Session

from app import storage
from app.auth import current_instructor
from app.database import get_db
from app.errors import Refused
from app.materials import find_material, find_place, list_materials, notify_admins, save_material
from app.models import CourseMaterial, User
from app.records import material_record
from app.schemas import CommentBody

router = APIRouter(prefix="/instructor", tags=["Instructor"], dependencies=[Depends(current_instructor)])


@router.get("/materials/pending")
def list_for_review(db: Session = Depends(get_db)):
    """FR15.4: the files waiting for an Instructor."""
    return [material_record(material) for material in list_materials(db, CourseMaterial.status == "pending")]


@router.get("/materials/{material_id}/link")
def open_material(material_id: uuid.UUID, db: Session = Depends(get_db)):
    """FR15.4: a link that opens the PDF and stops working after a few minutes."""
    return {"fileUrl": storage.file_link(find_material(db, material_id).file_url)}


def review(db, material_id, instructor, status, comment=None):
    """Saves the Instructor's decision and tells the Admins."""
    material = find_material(db, material_id)
    if material.status != "pending":
        raise Refused({"materialId": "This file was already reviewed."})
    material.status, material.comment = status, comment
    material.reviewer, material.reviewed_at = instructor, datetime.now(UTC)
    notify_admins(db, material, status)
    db.commit()
    return {"material": material_record(material)}


@router.post("/materials/{material_id}/approve")
def approve_material(material_id: uuid.UUID, instructor: User = Depends(current_instructor), db: Session = Depends(get_db)):
    """FR15.5"""
    return review(db, material_id, instructor, "approved")


@router.post("/materials/{material_id}/reject")
def reject_material(material_id: uuid.UUID, body: CommentBody, instructor: User = Depends(current_instructor), db: Session = Depends(get_db)):
    """FR15.6: a rejection needs a comment, so the Admin knows what to fix."""
    if not body.comment.strip():
        raise Refused({"comment": "Write a comment before you reject, so the Admin knows what to fix."})
    return review(db, material_id, instructor, "rejected", body.comment.strip())


@router.post("/materials")
def add_material(
    file: UploadFile | None = File(None),
    course_id: str = Form("", alias="courseId"),
    chapter_id: str = Form("", alias="chapterId"),
    use: str = Form("course"),
    instructor: User = Depends(current_instructor),
    db: Session = Depends(get_db),
):
    """FR15.7: the Instructor's own file needs no review, so it is saved as approved."""
    material = save_material(db, file, find_place(db, course_id, chapter_id), use, instructor, "approved")
    return {"material": material_record(material)}
