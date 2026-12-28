from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api import admin, ai, auth, candidates, evidence, github, jobs, matching, notifications, passport, recruiter, scoring
from app.core.config import settings
from app.database.session import SessionLocal, init_db
from app.services.skills_engine import seed_skill_catalog
from app.services.scoring_service import get_or_create_config


@asynccontextmanager
async def lifespan(_app: FastAPI):
    settings.upload_path.mkdir(parents=True, exist_ok=True)
    init_db()
    db = SessionLocal()
    try:
        seed_skill_catalog(db)
        get_or_create_config(db)
        db.commit()
    finally:
        db.close()
    yield


app = FastAPI(
    title="SkillProof AI API",
    description=(
        "Evidence-first, blind-hiring platform. Hire the Work, Not the Name. "
        "AI-assisted skill analysis never makes final hiring decisions."
    ),
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

for router in (
    auth.router,
    candidates.router,
    evidence.router,
    github.router,
    ai.router,
    scoring.router,
    passport.router,
    jobs.router,
    matching.router,
    recruiter.router,
    admin.router,
    notifications.router,
):
    app.include_router(router)


@app.exception_handler(Exception)
async def unhandled_exception_handler(_request: Request, exc: Exception):
    # Do not leak stack traces or secrets to clients.
    import logging

    logging.getLogger("skillproof").exception("Unhandled server error: %s", exc)
    return JSONResponse(status_code=500, content={"detail": "An unexpected server error occurred."})


@app.get("/", tags=["system"])
def root():
    return {
        "name": settings.app_name,
        "tagline": "Hire the Work, Not the Name.",
        "docs": "/docs",
        "health": "/api/health",
    }


@app.get("/api/health", tags=["system"])
def health():
    return {
        "status": "ok",
        "app": settings.app_name,
        "version": "1.0.0",
        "ai_engine": "rule-based NLP with optional local Ollama summaries",
        "ollama_enabled": settings.ollama_enabled,
    }
