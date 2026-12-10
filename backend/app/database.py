"""The connection to our PostgreSQL database. The tables already exist (database/schema.sql)."""

from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app import config

if not config.DATABASE_URL:
    raise RuntimeError("DATABASE_URL is missing. Copy backend/.env.example to backend/.env and fill it in.")

engine = create_engine(config.DATABASE_URL, pool_pre_ping=True)
SessionLocal = sessionmaker(engine, expire_on_commit=False)


def get_db():
    """One database session for each request."""
    with SessionLocal() as db:
        yield db
