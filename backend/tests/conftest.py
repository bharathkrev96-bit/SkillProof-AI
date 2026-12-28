import os
import shutil
import sys
import tempfile
from pathlib import Path

import pytest

BACKEND_DIR = Path(__file__).resolve().parents[1]
TEST_DB = BACKEND_DIR / "test_skillproof.db"
TEST_UPLOADS = Path(tempfile.mkdtemp(prefix="skillproof-test-uploads-"))

os.environ["DATABASE_URL"] = f"sqlite:///{TEST_DB.as_posix()}"
os.environ["UPLOAD_DIR"] = str(TEST_UPLOADS)
os.environ["JWT_SECRET"] = "test-secret-only"
os.environ["OLLAMA_ENABLED"] = "false"
os.environ["GITHUB_TOKEN"] = ""
sys.path.insert(0, str(BACKEND_DIR))

from fastapi.testclient import TestClient  # noqa: E402

from app.core.security import hash_password  # noqa: E402
from app.database.session import Base, SessionLocal, engine  # noqa: E402
from app.main import app  # noqa: E402
from app.models import User  # noqa: E402
from app.services.skills_engine import TAXONOMY  # noqa: E402

ADMIN_EMAIL = "admin@example.com"
ADMIN_PASSWORD = "Admin@12345"


def pytest_sessionfinish(session, exitstatus):
    shutil.rmtree(TEST_UPLOADS, ignore_errors=True)
    try:
        engine.dispose()
        TEST_DB.unlink(missing_ok=True)
    except Exception:
        pass


@pytest.fixture()
def client():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    for child in TEST_UPLOADS.iterdir():
        if child.is_dir():
            shutil.rmtree(child, ignore_errors=True)
        else:
            child.unlink(missing_ok=True)
    with TestClient(app) as test_client:
        yield test_client


def auth_headers(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture()
def admin_headers(client):
    db = SessionLocal()
    try:
        admin = db.query(User).filter(User.email == ADMIN_EMAIL).first()
        if admin is None:
            admin = User(email=ADMIN_EMAIL, password_hash=hash_password(ADMIN_PASSWORD), role="admin", is_active=True)
            db.add(admin)
            db.commit()
    finally:
        db.close()
    response = client.post("/api/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD})
    assert response.status_code == 200, response.text
    return auth_headers(response.json()["access_token"])


_counter = {"n": 0}


def unique_email(prefix: str) -> str:
    _counter["n"] += 1
    return f"{prefix}{_counter['n']}@example.com"


@pytest.fixture()
def candidate(client):
    email = unique_email("candidate")
    password = "Candidate@123"
    response = client.post(
        "/api/auth/register",
        json={"role": "candidate", "email": email, "password": password, "full_name": "Test Candidate"},
    )
    assert response.status_code == 201, response.text
    data = response.json()
    return {
        "email": email,
        "password": password,
        "token": data["access_token"],
        "headers": auth_headers(data["access_token"]),
        "user": data["user"],
        "profile_id": data["user"]["candidate_profile_id"],
    }


@pytest.fixture()
def recruiter(client):
    email = unique_email("recruiter")
    password = "Recruiter@123"
    response = client.post(
        "/api/auth/register",
        json={
            "role": "recruiter",
            "email": email,
            "password": password,
            "full_name": "Test Recruiter",
            "company": "Test Labs",
            "designation": "Hiring Manager",
        },
    )
    assert response.status_code == 201, response.text
    data = response.json()
    return {
        "email": email,
        "password": password,
        "token": data["access_token"],
        "headers": auth_headers(data["access_token"]),
        "user": data["user"],
    }


@pytest.fixture()
def sample_skills():
    return [item["name"] for item in TAXONOMY]
