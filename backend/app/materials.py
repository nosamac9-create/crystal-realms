"""Course material (class CourseMaterial): saving an uploaded PDF, listing the
files, telling the Admins about a review and deleting a file. Used by the staff routes."""

import logging
import re
import uuid
from datetime import UTC, datetime
from pathlib import Path

from botocore.exceptions import BotoCoreError, ClientError
from sqlalchemy import select
from sqlalchemy.orm import joinedload

from app import storage
from app.curriculum import find_chapter, find_course
from app.errors import Refused
from app.models import CourseMaterial, Notification, User
from app.pdf_check import MAX_BYTES, pdf_problem

log = logging.getLogger("uvicorn.error")
USES = ("course", "shelf")


def find_material(db, material_id):
    material = db.get(CourseMaterial, material_id)
    if not material:
        raise Refused({"materialId": "This file does not exist any more."}, status=404)
    return material


def find_place(db, course_id, chapter_id):
    """The course, and the chapter when the file is for one chapter."""
    if not chapter_id:
        return find_course(db, course_id), None
    chapter = find_chapter(db, course_id, chapter_id)
    return chapter.course, chapter


def read_pdf(file):
    """The file's name and bytes, after checking it is a real PDF under 50 MB."""
    name = Path(file.filename or "").name if file else ""
    content = file.file.read(MAX_BYTES + 1) if file else b""
    problem = pdf_problem(name, content)
    if problem:
        raise Refused({"file": problem})
    return name, content


def storage_name(file_name):
    """A safe copy of the file name for the storage path, so a PDF viewer shows a readable title."""
    stem = re.sub(r"[^A-Za-z0-9_-]+", "_", Path(file_name).stem).strip("_")
    # storage keys must be plain ASCII: a name in Arabic, for example, becomes "material.pdf"
    return f"{stem}.pdf" if len(re.findall(r"[A-Za-z]", stem)) >= 3 else "material.pdf"


def save_material(db, file, place, use, uploader, status, replaces=None):
    """Puts the PDF in storage and its row in the database."""
    name, content = read_pdf(file)
    course, chapter = place
    material = CourseMaterial(
        material_id=uuid.uuid4(), course=course, chapter=chapter, file_name=name, file_size=len(content),
        material_use=use if use in USES else "course", status=status, uploader=uploader, replaces=replaces,
    )
    if status == "approved":
        material.reviewer, material.reviewed_at = uploader, datetime.now(UTC)
    material.file_url = f"{course.game_code}/{material.material_id}/{storage_name(name)}"
    try:
        storage.save_pdf(material.file_url, content)
    except (BotoCoreError, ClientError):
        raise Refused({"file": "The file could not be saved in storage. Try again."}, status=502)
    db.add(material)
    db.commit()
    return material


def list_materials(db, *conditions):
    """Newest first. A rejected file that was answered with a corrected one is left out:
    the corrected file carries its comment."""
    replaced = select(CourseMaterial.replaces_material_id).where(CourseMaterial.replaces_material_id.is_not(None))
    related = [CourseMaterial.course, CourseMaterial.chapter, CourseMaterial.uploader, CourseMaterial.reviewer, CourseMaterial.replaces]
    query = (
        select(CourseMaterial)
        .where(CourseMaterial.material_id.not_in(replaced), *conditions)
        .order_by(CourseMaterial.uploaded_at.desc())
        .options(*[joinedload(relation) for relation in related])
    )
    return db.scalars(query).all()


def was_replaced(db, material):
    return db.scalar(select(CourseMaterial).where(CourseMaterial.replaces_material_id == material.material_id)) is not None


def isolated(text):
    """Wraps a name in Unicode isolate marks so an Arabic name keeps its order inside an English sentence."""
    return f"⁨{text}⁩"


def notify_admins(db, material, verb):
    """Every active Admin gets a notice, for example 'Dr. Omar rejected Stacks.pdf.'"""
    message = f"{isolated(material.reviewer.name)} {verb} {isolated(material.file_name)}."
    for admin in db.scalars(select(User).where(User.role == "admin", User.is_active)):
        db.add(Notification(user_id=admin.user_id, material_id=material.material_id, message=message))


def replaced_files(material):
    """The file and the older rejected files it answered as a corrected upload, newest first."""
    files = []
    while material:
        files.append(material)
        material = material.replaces
    return files


def delete_material(db, material):
    """Deletes the file from storage and its row. A corrected file takes the older rejected
    files it replaced with it: they are hidden behind it and would come back on their own."""
    files = replaced_files(material)
    delete_files(db, CourseMaterial.material_id.in_([file.material_id for file in files]))
    for file in files:
        db.delete(file)
    db.commit()


def delete_files(db, *conditions):
    """Removes the stored PDFs of the matching rows, before the rows themselves are deleted."""
    for key in db.scalars(select(CourseMaterial.file_url).where(*conditions)):
        try:
            storage.delete_file(key)
        except (BotoCoreError, ClientError):
            log.warning("Could not delete %s from storage", key)
