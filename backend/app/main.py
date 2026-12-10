"""The FastAPI app. Run it with: uv run uvicorn app.main:app --reload"""

from fastapi import FastAPI
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware

from app import config
from app.errors import Refused, refused_answer, wrong_shape_answer
from app.routers import accounts, admin, admin_courses, course_content, instructor, player

app = FastAPI(title="Crystal Realms API")

# lets the game's page call this server from the browser
app.add_middleware(
    CORSMiddleware,
    allow_origins=[config.FRONTEND_URL],
    allow_methods=["*"],
    allow_headers=["*"],
)

app.add_exception_handler(Refused, refused_answer)
app.add_exception_handler(RequestValidationError, wrong_shape_answer)

for area in (accounts, player, admin, admin_courses, instructor, course_content):
    app.include_router(area.router)


@app.get("/health")
def health():
    return {"status": "ok"}
