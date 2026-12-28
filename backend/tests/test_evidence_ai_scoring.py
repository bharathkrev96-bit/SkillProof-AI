import pytest

from tests.conftest import auth_headers, unique_email


def _evidence_payload(**overrides):
    base = {
        "title": "Library management API",
        "category": "Projects",
        "description": (
            "Built a REST API with Python, FastAPI and Docker containers for a college library. "
            "Used SQLite for persistence, wrote automated tests and documented setup steps in the README."
        ),
        "skills": ["FastAPI", "Python"],
        "date": "2025-10-01",
        "external_url": "https://example.com/library-api",
    }
    base.update(overrides)
    return base


def test_evidence_crud_documents_and_ownership(client, candidate):
    created = client.post("/api/evidence", headers=candidate["headers"], json=_evidence_payload())
    assert created.status_code == 201, created.text
    evidence = created.json()
    assert evidence["verification_status"] == "SELF_REPORTED"
    assert evidence["source"] == "manual"
    evidence_id = evidence["id"]

    second_email = unique_email("other")
    second = client.post(
        "/api/auth/register",
        json={"role": "candidate", "email": second_email, "password": "Candidate@123", "full_name": "Other Candidate"},
    ).json()
    other_headers = auth_headers(second["access_token"])

    assert client.get(f"/api/evidence/{evidence_id}", headers=other_headers).status_code == 404
    assert client.put(f"/api/evidence/{evidence_id}", headers=other_headers, json={"title": "Hacked title"}).status_code == 404
    assert client.delete(f"/api/evidence/{evidence_id}", headers=other_headers).status_code == 404

    listing = client.get("/api/evidence", headers=candidate["headers"])
    assert listing.status_code == 200
    assert len(listing.json()) == 1

    updated = client.put(
        f"/api/evidence/{evidence_id}",
        headers=candidate["headers"],
        json={"title": "Updated library API", "description": "Expanded description with PostgreSQL and pytest test coverage details."},
    )
    assert updated.status_code == 200, updated.text
    assert updated.json()["title"] == "Updated library API"
    assert updated.json()["verification_status"] == "SELF_REPORTED"

    # Document upload: valid text file.
    upload = client.post(
        f"/api/evidence/{evidence_id}/documents",
        headers=candidate["headers"],
        files={"file": ("project-notes.txt", b"Project notes: FastAPI service with tests.", "text/plain")},
    )
    assert upload.status_code == 201, upload.text
    document_id = upload.json()["id"]
    detail = client.get(f"/api/evidence/{evidence_id}", headers=candidate["headers"]).json()
    assert len(detail["documents"]) == 1

    download = client.get(f"/api/evidence/documents/{document_id}/download", headers=candidate["headers"])
    assert download.status_code == 200
    assert b"FastAPI service" in download.content
    assert client.get(f"/api/evidence/documents/{document_id}/download", headers=other_headers).status_code == 404

    # Invalid types and spoofed PDFs are rejected.
    exe = client.post(
        f"/api/evidence/{evidence_id}/documents",
        headers=candidate["headers"],
        files={"file": ("malware.exe", b"MZ\x90\x00", "application/octet-stream")},
    )
    assert exe.status_code == 415
    fake_pdf = client.post(
        f"/api/evidence/{evidence_id}/documents",
        headers=candidate["headers"],
        files={"file": ("fake.pdf", b"this is not a pdf", "application/pdf")},
    )
    assert fake_pdf.status_code == 400
    valid_pdf = client.post(
        f"/api/evidence/{evidence_id}/documents",
        headers=candidate["headers"],
        files={"file": ("certificate.pdf", b"%PDF-1.4\n1 0 obj\n<<>>\nendobj\n", "application/pdf")},
    )
    assert valid_pdf.status_code == 201

    oversized = client.post(
        f"/api/evidence/{evidence_id}/documents",
        headers=candidate["headers"],
        files={"file": ("huge.txt", b"a" * (5 * 1024 * 1024 + 1), "text/plain")},
    )
    assert oversized.status_code == 413

    deleted_doc = client.delete(f"/api/evidence/documents/{document_id}", headers=candidate["headers"])
    assert deleted_doc.status_code == 200
    assert len(client.get(f"/api/evidence/{evidence_id}", headers=candidate["headers"]).json()["documents"]) == 1

    deleted = client.delete(f"/api/evidence/{evidence_id}", headers=candidate["headers"])
    assert deleted.status_code == 200
    assert client.get("/api/evidence", headers=candidate["headers"]).json() == []


def test_evidence_validation(client, candidate):
    bad_url = client.post("/api/evidence", headers=candidate["headers"], json=_evidence_payload(external_url="ftp://example.com"))
    assert bad_url.status_code == 422
    bad_category = client.post("/api/evidence", headers=candidate["headers"], json=_evidence_payload(category="Invented"))
    assert bad_category.status_code == 422
    short_desc = client.post("/api/evidence", headers=candidate["headers"], json=_evidence_payload(description="Hi"))
    assert short_desc.status_code == 422


def test_ai_skill_extraction_is_grounded_and_labels_sources(client, candidate, admin_headers):
    from app.services.skills_engine import extract_skills

    # Grounding: JavaScript must not produce a false Java skill, and absent skills are not invented.
    names = {item["name"] for item in extract_skills("Built a JavaScript and TypeScript frontend with React.")}
    assert {"JavaScript", "TypeScript", "React"} <= names
    assert "Java" not in names
    assert "Kubernetes" not in names
    assert extract_skills("") == []

    client.put(
        "/api/candidates/me/profile",
        headers=candidate["headers"],
        json={"technical_skills": ["Python", "Communication", "Kubernetes"]},
    )
    client.post("/api/evidence", headers=candidate["headers"], json=_evidence_payload())
    analysis_response = client.get("/api/ai/analysis", headers=candidate["headers"])
    assert analysis_response.status_code == 200, analysis_response.text
    data = analysis_response.json()
    by_name = {item["name"]: item for item in data["extracted_skills"]}

    assert "Python" in by_name
    assert "FastAPI" in by_name
    assert "Docker" in by_name
    assert "SQLite" in by_name
    assert by_name["FastAPI"]["source"] == "SELF_REPORTED"
    assert "SELF_REPORTED" in by_name["FastAPI"]["sources"]
    assert "AI_INFERRED" in by_name["Python"]["sources"]
    assert by_name["Python"]["evidence_ids"]
    assert 0 < by_name["Python"]["confidence"] <= 100
    # Kubernetes is only self-reported on the profile and is NOT linked to evidence.
    assert by_name["Kubernetes"]["source"] == "SELF_REPORTED"
    assert by_name["Kubernetes"]["evidence_ids"] == []
    assert "Blockchain" not in by_name
    assert data["project_summaries"][0]["title"] == "Library management API"
    assert any("Kubernetes" in rec for rec in data["recommendations"])
    assert data["inputs"]["evidence_records"] == 1
    assert data["engine"].startswith("rule-based")

    # After admin approval, skills supported by that evidence become ADMIN_VERIFIED.
    evidence_id = data["project_summaries"][0]["evidence_id"]
    verify = client.post(
        f"/api/admin/evidence/{evidence_id}/verify",
        headers=admin_headers,
        json={"decision": "APPROVED", "notes": "Document and description checked."},
    )
    assert verify.status_code == 200, verify.text
    after = {item["name"]: item for item in client.get("/api/ai/analysis", headers=candidate["headers"]).json()["extracted_skills"]}
    assert after["Python"]["source"] == "ADMIN_VERIFIED"
    assert after["FastAPI"]["source"] == "ADMIN_VERIFIED"
    assert after["Kubernetes"]["source"] == "SELF_REPORTED"


def test_scoring_components_weights_history_and_zero_evidence(client, candidate, admin_headers):
    empty = client.get("/api/scoring/me", headers=candidate["headers"])
    assert empty.status_code == 200
    assert empty.json()["overall"] == 0
    assert empty.json()["weights"] == {
        "evidence_coverage": 30.0,
        "skill_relevance": 30.0,
        "verification_quality": 25.0,
        "project_depth": 15.0,
    }
    assert len(client.get("/api/scoring/history", headers=candidate["headers"]).json()) == 1

    evidence_ids = []
    categories = ["Projects", "Hackathons", "Internships", "Certifications", "Research Work"]
    for index, category in enumerate(categories):
        response = client.post(
            "/api/evidence",
            headers=candidate["headers"],
            json=_evidence_payload(
                title=f"Evidence item {index + 1}",
                category=category,
                description=(
                    f"Detailed {category} record number {index + 1}. Built and documented a Python and FastAPI project "
                    "with Docker, SQLite, automated tests and clear outcomes for real users. " * 2
                ),
                external_url=f"https://example.com/evidence-{index + 1}",
            ),
        )
        assert response.status_code == 201, response.text
        evidence_ids.append(response.json()["id"])

    score = client.get("/api/scoring/me", headers=candidate["headers"]).json()
    assert score["overall"] == pytest.approx(score["evidence_coverage"] + score["skill_relevance"] + score["verification_quality"] + score["project_depth"], abs=0.11)
    assert 0 < score["evidence_coverage"] <= 30
    assert 0 < score["skill_relevance"] <= 30
    assert 0 < score["verification_quality"] <= 25
    assert 0 < score["project_depth"] <= 15
    assert score["evidence_coverage"] == pytest.approx(30.0)  # 5 records, 4+ categories
    assert score["verification_quality"] == pytest.approx(25.0 * 0.20)  # manual submissions start Self-Reported
    assert score["breakdown"]["evidence_coverage"]["max_score"] == 30.0
    assert len(score["reasons"]) >= 4
    assert "not a definitive measure of ability" in score["disclaimer"]
    assert len(score["contributing_evidence"]) >= 5

    # Admin verification increases verification quality and total score.
    before = score["overall"]
    client.post(
        f"/api/admin/evidence/{evidence_ids[0]}/verify",
        headers=admin_headers,
        json={"decision": "APPROVED", "notes": "Checked."},
    )
    after = client.get("/api/scoring/me", headers=candidate["headers"]).json()
    assert after["verification_quality"] > score["verification_quality"]
    assert after["overall"] > before

    recalculated = client.post("/api/scoring/recalculate", headers=candidate["headers"])
    assert recalculated.status_code == 200
    history = client.get("/api/scoring/history", headers=candidate["headers"]).json()
    assert len(history) >= 8  # initial + 5 submissions + verify + manual recalculation
    assert history[0]["overall"] == recalculated.json()["overall"]


def test_github_analysis_saved_ai_inferred_and_errors(client, candidate, monkeypatch):
    import app.api.github as github_api
    from app.services.github_service import GitHubError, parse_repo_url

    assert parse_repo_url("https://github.com/octocat/Hello-World.git") == ("octocat", "Hello-World")
    assert parse_repo_url("github.com/octocat/Hello-World/tree/main") == ("octocat", "Hello-World")
    with pytest.raises(GitHubError):
        parse_repo_url("https://gitlab.com/octocat/Hello-World")
    with pytest.raises(GitHubError):
        parse_repo_url("https://github.com/onlyowner")

    fake_result = {
        "repo_url": "https://github.com/example/student-portal",
        "owner": "example",
        "repo_name": "student-portal",
        "description": "Student portal built with FastAPI, React and PostgreSQL",
        "languages": {"Python": 62000, "TypeScript": 31000, "Dockerfile": 400},
        "stars": 12,
        "forks": 3,
        "default_branch": "main",
        "html_url": "https://github.com/example/student-portal",
        "readme_excerpt": "# Student Portal\nA FastAPI and React app with Docker and PostgreSQL. Includes pytest tests and a GitHub Actions CI workflow.",
        "structure": ["backend/", "frontend/", "Dockerfile", "README.md"],
        "technologies": ["Python", "TypeScript", "Dockerfile", "FastAPI", "React", "PostgreSQL", "Docker"],
        "inferred_skills": ["Python", "TypeScript", "Docker", "FastAPI", "React", "PostgreSQL", "Testing", "CI/CD"],
        "analysis_note": "Public repository metadata was analysed. It does not confirm authorship.",
    }
    calls = {"count": 0}

    def fake_analyze(url):
        calls["count"] += 1
        assert url == "https://github.com/example/student-portal"
        return fake_result

    monkeypatch.setattr(github_api, "analyze_repository", fake_analyze)
    response = client.post(
        "/api/github/analyze", headers=candidate["headers"], json={"repo_url": "https://github.com/example/student-portal"}
    )
    assert response.status_code == 201, response.text
    body = response.json()
    assert body["repo_name"] == "student-portal"
    assert body["stars"] == 12
    assert "FastAPI" in body["inferred_skills"]
    assert "does not confirm authorship" in body["analysis_note"]
    assert body["evidence_id"] is not None

    evidence = client.get(f"/api/evidence/{body['evidence_id']}", headers=candidate["headers"]).json()
    assert evidence["verification_status"] == "AI_INFERRED"
    assert evidence["source"] == "github"
    assert "does not confirm authorship" in evidence["description"]

    # Analysing the same repository again updates the existing record instead of duplicating it.
    fake_result["stars"] = 20
    again = client.post(
        "/api/github/analyze", headers=candidate["headers"], json={"repo_url": "https://github.com/example/student-portal"}
    )
    assert again.status_code == 201
    repos = client.get("/api/github", headers=candidate["headers"]).json()
    assert len(repos) == 1
    assert repos[0]["stars"] == 20
    assert len(client.get("/api/evidence", headers=candidate["headers"]).json()) == 1

    analysis = client.get("/api/ai/analysis", headers=candidate["headers"]).json()
    by_name = {item["name"]: item for item in analysis["extracted_skills"]}
    assert by_name["FastAPI"]["source"] == "AI_INFERRED"
    assert by_name["FastAPI"]["repo_ids"]

    def raise_private(url):
        raise GitHubError("Repository is private. Only public repositories can be analysed.", 404)

    monkeypatch.setattr(github_api, "analyze_repository", raise_private)
    private = client.post(
        "/api/github/analyze", headers=candidate["headers"], json={"repo_url": "https://github.com/example/private-repo"}
    )
    assert private.status_code == 404

    def raise_rate(url):
        raise GitHubError("GitHub API rate limit reached. Try again later.", 429)

    monkeypatch.setattr(github_api, "analyze_repository", raise_rate)
    limited = client.post(
        "/api/github/analyze", headers=candidate["headers"], json={"repo_url": "https://github.com/example/another-repo"}
    )
    assert limited.status_code == 429

    # Real URL validation runs before any network access.
    monkeypatch.undo()
    invalid = client.post("/api/github/analyze", headers=candidate["headers"], json={"repo_url": "https://gitlab.com/a/b"})
    assert invalid.status_code == 422

    deleted = client.delete(f"/api/github/{body['id']}", headers=candidate["headers"])
    assert deleted.status_code == 200
    assert client.get("/api/github", headers=candidate["headers"]).json() == []
    assert client.get("/api/evidence", headers=candidate["headers"]).json() == []


def test_passport_generate_download_public_consent_and_privacy(client, candidate, recruiter, admin_headers):
    client.put(
        "/api/candidates/me/profile",
        headers=candidate["headers"],
        json={
            "full_name": "Private Person",
            "headline": "FastAPI learner",
            "phone": "+91 99999 11111",
            "location": "Pune",
            "education": "Example Institute of Technology",
            "degree": "B.Tech",
            "department": "CSE",
            "graduation_year": 2026,
            "technical_skills": ["Python", "FastAPI"],
            "github_url": "https://github.com/private-person",
        },
    )
    evidence = client.post("/api/evidence", headers=candidate["headers"], json=_evidence_payload()).json()

    preview = client.get("/api/passport/me", headers=candidate["headers"])
    assert preview.status_code == 200, preview.text
    preview_data = preview.json()
    assert preview_data["has_pdf"] is False
    assert preview_data["public_url"] is None
    assert preview_data["snapshot"]["profile"]["full_name"] == "Private Person"
    assert "phone" not in preview_data["snapshot"]["profile"]

    # Public access is denied before generation and before consent.
    no_token = client.get("/api/passport/public/does-not-exist")
    assert no_token.status_code == 404

    generated = client.post("/api/passport/generate", headers=candidate["headers"])
    assert generated.status_code == 200, generated.text
    passport = generated.json()
    assert passport["has_pdf"] is True
    assert passport["passport_number"].startswith("PP-")
    assert passport["share_token"] is None  # sharing is off by default
    assert passport["public_url"] is None

    pdf = client.get("/api/passport/pdf", headers=candidate["headers"])
    assert pdf.status_code == 200
    assert pdf.headers["content-type"].startswith("application/pdf")
    assert pdf.content.startswith(b"%PDF")
    assert len(pdf.content) > 2500

    # Enable public sharing: public endpoint returns snapshot without phone/email/private fields.
    sharing_on = client.put("/api/passport/sharing", headers=candidate["headers"], json={"public_sharing": True})
    assert sharing_on.status_code == 200
    share_token = sharing_on.json()["share_token"]
    assert share_token
    assert sharing_on.json()["public_url"].endswith(f"/passport/{share_token}")

    public = client.get(f"/api/passport/public/{share_token}")
    assert public.status_code == 200, public.text
    public_text = str(public.json())
    assert "Private Person" in public_text
    assert "phone" not in public.json()["snapshot"]["profile"]
    assert candidate["email"] not in public_text
    assert "+91 99999 11111" not in public_text
    assert "password" not in public_text.lower()

    # Blind recruiter view must NOT expose the public passport token or URL before reveal approval.
    blind = client.get(f"/api/recruiter/candidates/{candidate['profile_id']}", headers=recruiter["headers"]).json()
    assert blind["passport"]["public_url"] is None
    assert share_token not in str(blind)
    assert "Private Person" not in str(blind)

    # Admin can still see candidate identity for verification.
    admin_view = client.get(f"/api/admin/evidence/{evidence['id']}", headers=admin_headers).json()
    assert admin_view["candidate"]["full_name"] == "Private Person"

    # Disable sharing: the old public link stops working.
    sharing_off = client.put("/api/passport/sharing", headers=candidate["headers"], json={"public_sharing": False})
    assert sharing_off.status_code == 200
    assert sharing_off.json()["share_token"] is None
    assert client.get(f"/api/passport/public/{share_token}").status_code == 404
