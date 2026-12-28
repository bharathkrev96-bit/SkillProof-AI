from tests.conftest import auth_headers, unique_email


def test_health_and_registration_login_flow(client):
    health = client.get("/api/health")
    assert health.status_code == 200
    assert health.json()["status"] == "ok"

    email = unique_email("flow")
    payload = {"role": "candidate", "email": email, "password": "StrongPass1", "full_name": "Asha Rao"}
    register = client.post("/api/auth/register", json=payload)
    assert register.status_code == 201, register.text
    body = register.json()
    assert body["token_type"] == "bearer"
    assert body["user"]["role"] == "candidate"
    assert body["user"]["public_id"].startswith("SP-")
    assert "password" not in str(body).lower()

    duplicate = client.post("/api/auth/register", json=payload)
    assert duplicate.status_code == 409

    bad_login = client.post("/api/auth/login", json={"email": email, "password": "wrong-password"})
    assert bad_login.status_code == 401

    login = client.post("/api/auth/login", json={"email": email.upper(), "password": "StrongPass1"})
    assert login.status_code == 200
    token = login.json()["access_token"]

    me = client.get("/api/auth/me", headers=auth_headers(token))
    assert me.status_code == 200
    assert me.json()["email"] == email

    # Passwords are hashed in storage, never plaintext.
    from app.database.session import SessionLocal
    from app.models import User

    db = SessionLocal()
    try:
        stored = db.query(User).filter(User.email == email).first()
        assert stored.password_hash != "StrongPass1"
        assert stored.password_hash.startswith("pbkdf2_sha256$")
    finally:
        db.close()

    assert client.get("/api/auth/me").status_code == 401
    assert client.post("/api/auth/logout", headers=auth_headers(token)).status_code == 200


def test_registration_validation_and_role_rules(client):
    bad_email = client.post(
        "/api/auth/register",
        json={"role": "candidate", "email": "not-an-email", "password": "StrongPass1", "full_name": "Test User"},
    )
    assert bad_email.status_code == 422
    short_password = client.post(
        "/api/auth/register",
        json={"role": "candidate", "email": unique_email("short"), "password": "123", "full_name": "Test User"},
    )
    assert short_password.status_code == 422
    admin_register = client.post(
        "/api/auth/register",
        json={"role": "admin", "email": unique_email("eviladmin"), "password": "StrongPass1", "full_name": "Evil Admin"},
    )
    assert admin_register.status_code == 422


def test_role_based_access_control(client, candidate, recruiter, admin_headers):
    assert client.get("/api/candidates/me/profile", headers=recruiter["headers"]).status_code == 403
    assert client.get("/api/recruiter/overview", headers=candidate["headers"]).status_code == 403
    assert client.get("/api/recruiter/overview", headers=admin_headers).status_code == 403
    assert client.get("/api/admin/overview", headers=candidate["headers"]).status_code == 403
    assert client.get("/api/admin/overview", headers=recruiter["headers"]).status_code == 403
    assert client.get("/api/admin/overview").status_code == 401
    assert client.get("/api/admin/overview", headers=admin_headers).status_code == 200
    assert client.get("/api/candidates/me/profile", headers=candidate["headers"]).status_code == 200


def test_candidate_profile_update_persistence_and_completion(client, candidate):
    profile = client.get("/api/candidates/me/profile", headers=candidate["headers"]).json()
    assert profile["completion"] < 100
    assert profile["full_name"] == "Test Candidate"

    update = {
        "full_name": "Asha Rao",
        "headline": "Backend engineering student",
        "phone": "+91 90000 00000",
        "location": "Pune",
        "career_objective": "Build reliable APIs and prove skills with real work.",
        "education": "State University",
        "degree": "B.Tech",
        "department": "Computer Science",
        "graduation_year": 2026,
        "technical_skills": ["Python", "FastAPI", "SQL", "python", "React"],
        "soft_skills": ["Communication", "Teamwork"],
        "github_url": "https://github.com/example",
        "linkedin_url": "https://linkedin.com/in/example",
        "portfolio_url": "https://example.com",
    }
    response = client.put("/api/candidates/me/profile", headers=candidate["headers"], json=update)
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["full_name"] == "Asha Rao"
    assert body["technical_skills"] == ["Python", "FastAPI", "SQL", "React"]
    assert body["completion"] >= 90
    assert body["email"] == candidate["email"]

    refreshed = client.get("/api/candidates/me/profile", headers=candidate["headers"]).json()
    assert refreshed["degree"] == "B.Tech"
    assert refreshed["graduation_year"] == 2026

    invalid = client.put(
        "/api/candidates/me/profile", headers=candidate["headers"], json={"portfolio_url": "not-a-url"}
    )
    assert invalid.status_code == 422
    bad_year = client.put(
        "/api/candidates/me/profile", headers=candidate["headers"], json={"graduation_year": 1800}
    )
    assert bad_year.status_code == 422

    overview = client.get("/api/candidates/me/overview", headers=candidate["headers"])
    assert overview.status_code == 200
    assert overview.json()["profile_completion"] == body["completion"]
    assert any(item["title"] == "Profile updated" for item in client.get("/api/notifications", headers=candidate["headers"]).json())


def test_resume_upload_download_and_remove(client, candidate):
    content = b"Jane Doe\nSkills: Python, FastAPI, SQL, Docker\nExperience: built REST APIs with Python."
    upload = client.post(
        "/api/candidates/me/resume",
        headers=candidate["headers"],
        files={"file": ("resume.txt", content, "text/plain")},
    )
    assert upload.status_code == 200, upload.text
    body = upload.json()
    assert body["has_resume"] is True
    assert body["resume_filename"] == "resume.txt"
    assert body["resume_text_available"] is True

    download = client.get("/api/candidates/me/resume", headers=candidate["headers"])
    assert download.status_code == 200
    assert download.content == content

    # Resume text feeds the AI extraction without inventing unrelated skills.
    analysis = client.get("/api/ai/analysis", headers=candidate["headers"]).json()
    names = {item["name"] for item in analysis["extracted_skills"]}
    assert {"Python", "FastAPI", "SQL", "Docker"} <= names
    assert "Blockchain" not in names

    bad = client.post(
        "/api/candidates/me/resume",
        headers=candidate["headers"],
        files={"file": ("virus.exe", b"MZ", "application/octet-stream")},
    )
    assert bad.status_code == 415

    removed = client.delete("/api/candidates/me/resume", headers=candidate["headers"])
    assert removed.status_code == 200
    assert removed.json()["has_resume"] is False
    assert client.get("/api/candidates/me/resume", headers=candidate["headers"]).status_code == 404
