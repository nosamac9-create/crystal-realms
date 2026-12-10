"""The database tables as SQLAlchemy models.

They follow database/schema.sql column by column. The tables are created by
that file in Supabase, never from here.
"""

import uuid
from datetime import datetime

from sqlalchemy import Column, DateTime, ForeignKey, Table, Text, UniqueConstraint, Uuid, func
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship


class Base(DeclarativeBase):
    pass


def uuid_key():
    return mapped_column(Uuid, primary_key=True, default=uuid.uuid4)


def timestamp(**options):
    return mapped_column(DateTime(timezone=True), **options)


class User(Base):
    """One table for all roles: player, admin and instructor."""

    __tablename__ = "users"

    user_id: Mapped[uuid.UUID] = uuid_key()
    name: Mapped[str] = mapped_column(Text)
    email: Mapped[str] = mapped_column(Text, unique=True)
    password_hash: Mapped[str] = mapped_column(Text)
    role: Mapped[str] = mapped_column(Text)
    is_active: Mapped[bool] = mapped_column(default=True)
    created_at: Mapped[datetime] = timestamp(server_default=func.now())


class Major(Base):
    """A major. Each one is a realm in the game."""

    __tablename__ = "majors"

    major_id: Mapped[uuid.UUID] = uuid_key()
    code: Mapped[str | None] = mapped_column(Text, unique=True)
    name: Mapped[str] = mapped_column(Text, unique=True)


class PlayerLearner(Base):
    """The extra data of a player-learner."""

    __tablename__ = "player_learners"

    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.user_id", ondelete="CASCADE"), primary_key=True)
    display_name: Mapped[str | None] = mapped_column(Text)
    level: Mapped[int] = mapped_column(default=1)
    xp: Mapped[int] = mapped_column(default=0)
    language: Mapped[str] = mapped_column(Text, default="en")
    character_type: Mapped[str | None] = mapped_column(Text)
    skin_tone: Mapped[str | None] = mapped_column(Text)
    hair_style: Mapped[str | None] = mapped_column(Text)
    hair_color: Mapped[str | None] = mapped_column(Text)
    major_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("majors.major_id", ondelete="SET NULL"))
    first_login_done: Mapped[bool] = mapped_column(default=False)

    user: Mapped[User] = relationship()
    major: Mapped[Major | None] = relationship()


# the other majors whose students may take a course
course_shared_majors = Table(
    "course_shared_majors",
    Base.metadata,
    Column("course_id", ForeignKey("courses.course_id", ondelete="CASCADE"), primary_key=True),
    Column("major_id", ForeignKey("majors.major_id", ondelete="CASCADE"), primary_key=True),
)


class Course(Base):
    __tablename__ = "courses"
    __table_args__ = (UniqueConstraint("major_id", "code"),)

    course_id: Mapped[uuid.UUID] = uuid_key()
    major_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("majors.major_id", ondelete="CASCADE"))
    code: Mapped[str] = mapped_column(Text)
    title: Mapped[str] = mapped_column(Text)
    game_code: Mapped[str | None] = mapped_column(Text, unique=True)

    major: Mapped[Major] = relationship()
    shared_majors: Mapped[list[Major]] = relationship(secondary=course_shared_majors)


class Chapter(Base):
    __tablename__ = "chapters"
    __table_args__ = (UniqueConstraint("course_id", "chapter_order"), UniqueConstraint("course_id", "code"))

    chapter_id: Mapped[uuid.UUID] = uuid_key()
    course_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("courses.course_id", ondelete="CASCADE"))
    code: Mapped[str | None] = mapped_column(Text)
    title: Mapped[str] = mapped_column(Text)
    chapter_order: Mapped[int]
    concept_map_confirmed: Mapped[bool] = mapped_column(default=False)

    course: Mapped[Course] = relationship()


# a concept can need other concepts first
concept_prerequisites = Table(
    "concept_prerequisites",
    Base.metadata,
    Column("concept_id", ForeignKey("concepts.concept_id", ondelete="CASCADE"), primary_key=True),
    Column("prerequisite_id", ForeignKey("concepts.concept_id", ondelete="CASCADE"), primary_key=True),
)


class Concept(Base):
    __tablename__ = "concepts"
    __table_args__ = (UniqueConstraint("chapter_id", "code"),)

    concept_id: Mapped[uuid.UUID] = uuid_key()
    chapter_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("chapters.chapter_id", ondelete="CASCADE"))
    code: Mapped[str | None] = mapped_column(Text)
    name: Mapped[str] = mapped_column(Text)
    difficulty: Mapped[int] = mapped_column(default=1)

    chapter: Mapped[Chapter] = relationship()
    prerequisites: Mapped[list["Concept"]] = relationship(
        secondary=concept_prerequisites,
        primaryjoin=concept_id == concept_prerequisites.c.concept_id,
        secondaryjoin=concept_id == concept_prerequisites.c.prerequisite_id,
    )


class CourseMaterial(Base):
    """A PDF uploaded by the Admin or the Instructor."""

    __tablename__ = "course_materials"

    material_id: Mapped[uuid.UUID] = uuid_key()
    course_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("courses.course_id", ondelete="CASCADE"))
    chapter_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("chapters.chapter_id", ondelete="SET NULL"))
    file_name: Mapped[str] = mapped_column(Text)
    # the file's path in the storage bucket; a link to open it is made on request
    file_url: Mapped[str] = mapped_column(Text)
    file_size: Mapped[int | None]
    replaces_material_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("course_materials.material_id", ondelete="SET NULL"))
    material_use: Mapped[str] = mapped_column(Text, default="course")
    status: Mapped[str] = mapped_column(Text, default="pending")
    comment: Mapped[str | None] = mapped_column(Text)
    uploaded_by: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("users.user_id", ondelete="SET NULL"))
    reviewed_by: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("users.user_id", ondelete="SET NULL"))
    uploaded_at: Mapped[datetime] = timestamp(server_default=func.now())
    reviewed_at: Mapped[datetime | None] = timestamp()

    course: Mapped[Course] = relationship()
    chapter: Mapped[Chapter | None] = relationship()
    uploader: Mapped[User | None] = relationship(foreign_keys=[uploaded_by])
    reviewer: Mapped[User | None] = relationship(foreign_keys=[reviewed_by])
    replaces: Mapped["CourseMaterial | None"] = relationship(remote_side=[material_id])


class PasswordResetToken(Base):
    """A password reset link. Only a hash of the token is stored."""

    __tablename__ = "password_reset_tokens"

    token_id: Mapped[uuid.UUID] = uuid_key()
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.user_id", ondelete="CASCADE"))
    token_hash: Mapped[str] = mapped_column(Text)
    expires_at: Mapped[datetime] = timestamp()
    used_at: Mapped[datetime | None] = timestamp()

    user: Mapped[User] = relationship()


class Notification(Base):
    """A notice for one user, for example an Admin when material is rejected."""

    __tablename__ = "notifications"

    notification_id: Mapped[uuid.UUID] = uuid_key()
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.user_id", ondelete="CASCADE"))
    material_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("course_materials.material_id", ondelete="CASCADE"))
    message: Mapped[str] = mapped_column(Text)
    is_read: Mapped[bool] = mapped_column(default=False)
    created_at: Mapped[datetime] = timestamp(server_default=func.now())
