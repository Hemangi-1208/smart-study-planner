from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import auth, commitments, notifications, profile, sessions, subjects, tasks, topics
from app.config import get_settings

app = FastAPI(title="Smart Study Planner API", version="0.2.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=get_settings().cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

for module in (auth, subjects, topics, tasks, sessions, commitments, notifications, profile):
    app.include_router(module.router, prefix="/api")


@app.get("/api/health", tags=["health"])
def health() -> dict[str, str]:
    return {"status": "ok"}
