"""The FastAPI app. Run it with: uv run uvicorn app.main:app --reload"""

from fastapi import FastAPI

app = FastAPI(title="Crystal Realms API")


@app.get("/health")
def health():
    return {"status": "ok"}
