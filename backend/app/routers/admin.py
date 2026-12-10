"""Admin (class Admin): create Admin and Instructor accounts (FR15.10), upload
course material for review (FR15.2) and read the Instructors' decisions."""

import uuid

from fastapi import APIRouter, Depends, File, Form, UploadFile
from sqlalchemy import func, select, update
from sqlalchemy.orm import Session

from app.auth import current_admin
from app.database import get_db
from app.errors import Refused
from app.materials import find_material, find_place, save_material, was_replaced
from app.models import Notification, User
from app.records import material_record, notice_record, user_record
from app.schemas import AccountBody, ActiveBody
from app.security import hash_password
from app.validation import clean_email, email_problem, only_problems, password_problem

router = APIRouter(prefix="/admin", tags=["Admin"], dependencies=[Depends(current_admin)])

STAFF_ROLES = ("admin", "instructor")


def active_admins(db):
    return db.scalar(select(func.count()).select_from(User).where(User.role == "admin", User.is_active))


def can_be_disabled(user, admins_left):
    """The last Admin who can still log in must stay active."""
    return not (user.role == "admin" and user.is_active and admins_left == 1)


@router.get("/accounts")
def list_staff_accounts(db: Session = Depends(get_db)):
    """Every Admin and Instructor account, each with whether it may be switched off."""
    staff = db.scalars(select(User).where(User.role.in_(STAFF_ROLES)).order_by(User.created_at)).all()
    admins_left = active_admins(db)
    return [{**user_record(user), "canBeDisabled": can_be_disabled(user, admins_left)} for user in staff]


@router.post("/accounts")
def create_account(body: AccountBody, db: Session = Depends(get_db)):
    """FR15.10: staff cannot register themselves, an Admin makes their accounts."""
    email_used = db.scalar(select(User).where(User.email == clean_email(body.email))) is not None
    errors = only_problems({
        "name": "" if body.name.strip() else "Enter the person's name.",
        "email": email_problem(body.email) or ("An account already uses this email." if email_used else ""),
        "role": "" if body.role in STAFF_ROLES else "Choose Admin or Instructor.",
        "password": password_problem(body.password),
    })
    if errors:
        raise Refused(errors)
    user = User(name=body.name.strip(), email=clean_email(body.email), password_hash=hash_password(body.password), role=body.role)
    db.add(user)
    db.commit()
    return {"user": user_record(user)}


@router.put("/accounts/{user_id}/active")
def set_account_active(user_id: uuid.UUID, body: ActiveBody, db: Session = Depends(get_db)):
    """Switch a staff account off or on again. A disabled account cannot log in."""
    user = db.get(User, user_id)
    if not user or user.role not in STAFF_ROLES:
        raise Refused({"account": "This staff account does not exist."}, status=404)
    if not body.active and not can_be_disabled(user, active_admins(db)):
        raise Refused({"account": "At least one Admin must stay active."})
    user.is_active = body.active
    db.commit()
    return {"user": user_record(user)}


@router.post("/materials")
def upload_material(
    file: UploadFile | None = File(None),
    course_id: str = Form("", alias="courseId"),
    chapter_id: str = Form("", alias="chapterId"),
    use: str = Form("course"),
    admin: User = Depends(current_admin),
    db: Session = Depends(get_db),
):
    """FR15.2: the Admin's PDF is saved as pending and waits for an Instructor's review."""
    material = save_material(db, file, find_place(db, course_id, chapter_id), use, admin, "pending")
    return {"material": material_record(material)}


@router.post("/materials/{material_id}/corrected")
def upload_corrected_file(material_id: uuid.UUID, file: UploadFile | None = File(None), admin: User = Depends(current_admin), db: Session = Depends(get_db)):
    """The Admin answers a rejection with a corrected file, which waits for review again."""
    rejected = find_material(db, material_id)
    if rejected.status != "rejected" or was_replaced(db, rejected):
        raise Refused({"file": "Only a rejected file can be answered with a corrected one."})
    place = (rejected.course, rejected.chapter)
    material = save_material(db, file, place, rejected.material_use, admin, "pending", replaces=rejected)
    return {"material": material_record(material)}


@router.get("/notifications")
def list_unread_notices(admin: User = Depends(current_admin), db: Session = Depends(get_db)):
    """The Instructors' decisions this Admin has not read yet, newest first."""
    query = select(Notification).where(Notification.user_id == admin.user_id, Notification.is_read.is_(False))
    return [notice_record(notice) for notice in db.scalars(query.order_by(Notification.created_at.desc()))]


@router.post("/notifications/read")
def mark_notices_read(admin: User = Depends(current_admin), db: Session = Depends(get_db)):
    db.execute(update(Notification).where(Notification.user_id == admin.user_id).values(is_read=True))
    db.commit()
    return {"read": True}
