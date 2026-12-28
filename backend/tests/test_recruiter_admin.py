from tests.conftest import ADMIN_EMAIL, auth_headers, unique_email


def _register_candidate(client, name="Test Candidate"):
    email = unique_email("cand")
    response = client.post(
        "/api/auth/register",
        json={"role": "candidate", "email": email, "password": "Candidate@123", "full_name": name},
    )
    assert response.status_code == 201, response.text
    data = response.json()
    return {
        "email": email,
        "headers": auth_headers(data["access_token"]),
        "user": data["user"],
        "profile_id": data["user"]["candidate_profile_id"],
    }


def _register_recruiter(client, name="Test Recruiter"):
    email = unique_email("rec")
    response = client.post(
        "/api/auth/register",
        json={"role": "recruiter", "email": email, "password": "Recruiter@123", "full_name": name, "company": "Blind Labs"},
    )
    assert response.status_code == 201, response.text
    data = response.json()
    return {"email": email, "headers": auth_headers(data["access_token"]), "user": data["user"]}


def _create_job(client, recruiter, **overrides):
    payload = {
        "title": "Junior Backend Engineer",
        "company": "Blind Labs",
        "description": "Build APIs with Python and FastAPI. Use Docker and SQL.",
        "location": "Remote",
        "job_type": "Full-time",
        "experience_min": 0,
        "experience_max": 2,
        "required_skills": ["Python", "FastAPI", "Docker", "SQL", "Kubernetes"],
    }
    payload.update(overrides)
    return client.post("/api/jobs", headers=recruiter["headers"], json=payload)


def test_job_crud_authorization_and_matching(client, candidate, recruiter):
    created = _create_job(client, recruiter)
    assert created.status_code == 201, created.text
    job = created.json()
    assert job["required_skills"] == ["Python", "FastAPI", "Docker", "SQL", "Kubernetes"]
    job_id = job["id"]

    other = _register_recruiter(client, "Other Recruiter")
    assert client.get(f"/api/jobs/{job_id}", headers=other["headers"]).status_code == 403
    assert client.put(f"/api/jobs/{job_id}", headers=other["headers"], json={"title": "Stolen"}).status_code == 403
    assert client.delete(f"/api/jobs/{job_id}", headers=other["headers"]).status_code == 403
    assert client.get(f"/api/jobs/{job_id}", headers=candidate["headers"]).status_code == 200

    no_skills = _create_job(client, recruiter, required_skills=[])
    assert no_skills.status_code == 422
    bad_exp = _create_job(client, recruiter, experience_min=5, experience_max=2)
    assert bad_exp.status_code == 422
    candidate_create = client.post("/api/jobs", headers=candidate["headers"], json={"title": "Nope", "required_skills": ["Python"]})
    assert candidate_create.status_code == 403

    updated = client.put(
        f"/api/jobs/{job_id}",
        headers=recruiter["headers"],
        json={"title": "Backend Engineer (Graduate)", "experience_max": 1},
    )
    assert updated.status_code == 200, updated.text
    assert updated.json()["title"] == "Backend Engineer (Graduate)"

    # Candidate gap analysis uses real profile, evidence and job data.
    client.put(
        "/api/candidates/me/profile",
        headers=candidate["headers"],
        json={"full_name": "Gap Candidate", "technical_skills": ["Python", "SQL", "Communication"]},
    )
    client.post(
        "/api/evidence",
        headers=candidate["headers"],
        json={
            "title": "Containerised API project",
            "category": "Projects",
            "description": "Built REST APIs with Python, FastAPI and Docker containers backed by SQLite storage. Documented local setup and tests.",
            "skills": ["Python", "FastAPI"],
            "external_url": "https://example.com/api-project",
        },
    )
    gaps = client.get("/api/matching/jobs", headers=candidate["headers"])
    assert gaps.status_code == 200, gaps.text
    job_gap = next(item for item in gaps.json() if item["job"]["id"] == job_id)
    assert job_gap["matched_count"] == 3
    assert job_gap["partial_count"] == 1
    assert job_gap["missing_count"] == 1
    assert job_gap["readiness_score"] == 70
    assert job_gap["readiness_indicator"] == "DEVELOPING"

    detail = client.get(f"/api/matching/jobs/{job_id}", headers=candidate["headers"]).json()
    assert {item["name"] for item in detail["matched_skills"]} == {"Python", "FastAPI", "Docker"}
    assert [item["name"] for item in detail["partial_skills"]] == ["SQL"]
    assert detail["partial_skills"][0]["reason"]
    assert [item["name"] for item in detail["missing_skills"]] == ["Kubernetes"]
    assert any(project["skill"] == "Kubernetes" for project in detail["recommended_projects"])
    assert detail["learning_areas"]

    # Adding evidence for SQL closes the gap and changes readiness.
    client.post(
        "/api/evidence",
        headers=candidate["headers"],
        json={
            "title": "Sales reporting queries",
            "category": "Projects",
            "description": "Wrote SQL joins and aggregate queries for a class project and documented the results.",
            "skills": ["SQL"],
        },
    )
    after = client.get(f"/api/matching/jobs/{job_id}", headers=candidate["headers"]).json()
    assert after["matched_count"] == 4
    assert after["partial_count"] == 0
    assert after["readiness_score"] == 80
    assert after["readiness_indicator"] == "READY"

    assert client.delete(f"/api/jobs/{job_id}", headers=recruiter["headers"]).status_code == 200
    assert client.get(f"/api/jobs/{job_id}", headers=candidate["headers"]).status_code == 404
    assert client.get(f"/api/jobs/{job_id}", headers=recruiter["headers"]).status_code == 404


def _prepare_blind_candidate(client, name="Hidden Name"):
    candidate = _register_candidate(client, name)
    profile = client.put(
        "/api/candidates/me/profile",
        headers=candidate["headers"],
        json={
            "full_name": name,
            "headline": "Secret Headline",
            "phone": "+91 88888 77777",
            "location": "Secret City",
            "education": "Secret University of Technology",
            "degree": "B.Tech",
            "department": "Computer Science",
            "graduation_year": 2026,
            "technical_skills": ["Python", "FastAPI", "SQL", "Docker"],
            "linkedin_url": "https://linkedin.com/in/hidden-person",
            "github_url": "https://github.com/hidden-person",
        },
    )
    assert profile.status_code == 200
    evidence = client.post(
        "/api/evidence",
        headers=candidate["headers"],
        json={
            "title": "Library API project",
            "category": "Projects",
            "description": "Built a REST API with Python, FastAPI and Docker for a library. Used SQLite and documented all endpoints.",
            "skills": ["Python", "FastAPI", "Docker"],
            "external_url": "https://example.com/hidden-person/library",
        },
    ).json()
    doc = client.post(
        f"/api/evidence/{evidence['id']}/documents",
        headers=candidate["headers"],
        files={"file": ("hidden-name-certificate.txt", b"Private supporting document", "text/plain")},
    )
    assert doc.status_code == 201
    return candidate, evidence


def test_blind_hiring_privacy_compare_and_reveal_workflow(client, recruiter, admin_headers):
    candidate_a, evidence_a = _prepare_blind_candidate(client, "Hidden Name")
    candidate_b, _ = _prepare_blind_candidate(client, "Second Secret")
    job = _create_job(client, recruiter).json()
    other_recruiter = _register_recruiter(client, "Other Recruiter")

    pool = client.get("/api/recruiter/candidates", headers=recruiter["headers"])
    assert pool.status_code == 200, pool.text
    assert pool.json()["total"] == 2
    pool_text = str(pool.json())
    for secret in ["Hidden Name", "Second Secret", candidate_a["email"], "Secret University", "hidden-person", "+91 88888 77777", "Secret Headline", "hidden-name-certificate.txt", "example.com/hidden-person/library"]:
        assert secret not in pool_text, f"Blind pool leaked: {secret}"

    row_a = next(item for item in pool.json()["candidates"] if item["id"] == candidate_a["profile_id"])
    assert row_a["anonymous_id"].startswith("CAND-")
    assert row_a["identity_revealed"] is False
    assert row_a["identity"] is None
    assert row_a["passport"]["public_url"] is None
    assert row_a["evidence"][0]["has_document"] is True
    assert "documents" not in row_a["evidence"][0]
    assert "external_url" not in row_a["evidence"][0]
    assert row_a["score"]["overall"] > 0
    assert row_a["repositories"] == []

    # Filters work on demonstrated skills and verification state.
    by_skill = client.get("/api/recruiter/candidates?skill=FastAPI", headers=recruiter["headers"]).json()
    assert by_skill["total"] == 2
    none_skill = client.get("/api/recruiter/candidates?skill=Kubernetes", headers=recruiter["headers"]).json()
    assert none_skill["total"] == 0
    self_reported_filter = client.get("/api/recruiter/candidates?verification=SELF_REPORTED", headers=recruiter["headers"]).json()
    assert self_reported_filter["total"] == 2
    ai_filter = client.get("/api/recruiter/candidates?verification=AI_INFERRED", headers=recruiter["headers"]).json()
    assert ai_filter["total"] == 0
    verified_filter = client.get("/api/recruiter/candidates?verification=ANY_VERIFIED", headers=recruiter["headers"]).json()
    assert verified_filter["total"] == 0
    min_score_filter = client.get("/api/recruiter/candidates?min_score=99", headers=recruiter["headers"]).json()
    assert min_score_filter["total"] == 0

    # Comparison is also anonymised at the API level.
    compare = client.get(
        f"/api/recruiter/candidates/compare?ids={candidate_a['profile_id']},{candidate_b['profile_id']}",
        headers=recruiter["headers"],
    )
    assert compare.status_code == 200, compare.text
    compare_text = str(compare.json())
    assert "Hidden Name" not in compare_text and "Second Secret" not in compare_text
    assert len(compare.json()["candidates"]) == 2
    assert any(row["skill"] == "FastAPI" for row in compare.json()["skill_matrix"])
    assert client.get(
        f"/api/recruiter/candidates/compare?ids={candidate_a['profile_id']}", headers=recruiter["headers"]
    ).status_code == 422
    assert client.get(
        f"/api/recruiter/candidates/compare?ids={candidate_a['profile_id']},{candidate_b['profile_id']}",
        headers=candidate_a["headers"],
    ).status_code == 403

    # Detail before reveal: no identity.
    before = client.get(f"/api/recruiter/candidates/{candidate_a['profile_id']}", headers=recruiter["headers"])
    assert before.status_code == 200
    assert before.json()["identity"] is None
    assert before.json()["reveal_status"] is None

    # Reveal request requires a meaningful reason and a real candidate.
    short_reason = client.post(
        "/api/recruiter/reveal-requests", headers=recruiter["headers"], json={"candidate_id": candidate_a["profile_id"], "reason": "short"}
    )
    assert short_reason.status_code == 422
    request = client.post(
        "/api/recruiter/reveal-requests",
        headers=recruiter["headers"],
        json={
            "candidate_id": candidate_a["profile_id"],
            "job_id": job["id"],
            "reason": "The candidate is in the final interview round and we need identity details for the offer process.",
        },
    )
    assert request.status_code == 201, request.text
    request_id = request.json()["id"]
    assert request.json()["status"] == "PENDING"
    assert request.json()["anonymous_id"] == row_a["anonymous_id"]

    duplicate = client.post(
        "/api/recruiter/reveal-requests",
        headers=recruiter["headers"],
        json={"candidate_id": candidate_a["profile_id"], "reason": "A second request while the first is still pending."},
    )
    assert duplicate.status_code == 409

    still_blind = client.get(f"/api/recruiter/candidates/{candidate_a['profile_id']}", headers=recruiter["headers"]).json()
    assert still_blind["identity"] is None
    assert still_blind["reveal_status"] == "PENDING"
    assert "Hidden Name" not in str(still_blind)

    # Only an admin can review reveal requests.
    review_body = {"decision": "APPROVED", "admin_note": "Reason checked and approved."}
    assert client.post(f"/api/admin/reveal-requests/{request_id}/review", headers=recruiter["headers"], json=review_body).status_code == 403
    admin_list = client.get("/api/admin/reveal-requests", headers=admin_headers).json()
    assert admin_list[0]["recruiter"]["full_name"] == "Test Recruiter"
    assert admin_list[0]["candidate"]["full_name"] == "Hidden Name"

    approved = client.post(f"/api/admin/reveal-requests/{request_id}/review", headers=admin_headers, json=review_body)
    assert approved.status_code == 200, approved.text
    assert approved.json()["status"] == "APPROVED"
    assert client.post(f"/api/admin/reveal-requests/{request_id}/review", headers=admin_headers, json=review_body).status_code == 409

    revealed = client.get(f"/api/recruiter/candidates/{candidate_a['profile_id']}", headers=recruiter["headers"]).json()
    assert revealed["identity_revealed"] is True
    assert revealed["identity"]["full_name"] == "Hidden Name"
    assert revealed["identity"]["email"] == candidate_a["email"]
    assert revealed["identity"]["education"] == "Secret University of Technology"
    assert revealed["evidence"][0]["external_url"] == "https://example.com/hidden-person/library"
    assert revealed["evidence"][0]["documents"][0]["filename"] == "hidden-name-certificate.txt"

    # Approval applies only to the requesting recruiter and candidate pair.
    other_view = client.get(f"/api/recruiter/candidates/{candidate_a['profile_id']}", headers=other_recruiter["headers"]).json()
    assert other_view["identity"] is None
    assert "Hidden Name" not in str(other_view)
    other_pool = client.get("/api/recruiter/candidates", headers=other_recruiter["headers"]).json()
    assert "Hidden Name" not in str(other_pool)

    notifications = client.get("/api/notifications", headers=candidate_a["headers"]).json()
    titles = [item["title"] for item in notifications]
    assert "Identity reveal requested" in titles
    assert "Identity reveal request approved" in titles

    # Admin audit log records the reveal decision.
    logs = client.get("/api/admin/audit-logs?action=reveal.", headers=admin_headers).json()
    assert any(log["action"] == "reveal.approved" for log in logs)

    rejected_request = client.post(
        "/api/recruiter/reveal-requests",
        headers=recruiter["headers"],
        json={"candidate_id": candidate_b["profile_id"], "reason": "We want to check identity before any interview."},
    ).json()
    rejected = client.post(
        f"/api/admin/reveal-requests/{rejected_request['id']}/review",
        headers=admin_headers,
        json={"decision": "REJECTED", "admin_note": "Insufficient justification at this stage."},
    )
    assert rejected.status_code == 200
    rejected_view = client.get(f"/api/recruiter/candidates/{candidate_b['profile_id']}", headers=recruiter["headers"]).json()
    assert rejected_view["identity"] is None
    assert rejected_view["reveal_status"] == "REJECTED"
    assert "Second Secret" not in str(rejected_view)


def test_shortlist_notes_notifications_and_overview(client, recruiter):
    candidate, _evidence = _prepare_blind_candidate(client, "Shortlist Person")
    blind = client.get("/api/recruiter/candidates", headers=recruiter["headers"]).json()["candidates"][0]
    job = _create_job(client, recruiter).json()
    other = _register_recruiter(client, "Other Recruiter")

    added = client.post(
        "/api/recruiter/shortlist",
        headers=recruiter["headers"],
        json={"candidate_id": blind["id"], "job_id": job["id"], "status": "SHORTLISTED"},
    )
    assert added.status_code == 201, added.text
    entry = added.json()
    assert entry["anonymous_id"] == blind["anonymous_id"]
    assert entry["display_name"] == blind["anonymous_id"]
    assert entry["identity_revealed"] is False
    assert "Shortlist Person" not in str(entry)
    shortlist_id = entry["id"]

    duplicate = client.post(
        "/api/recruiter/shortlist",
        headers=recruiter["headers"],
        json={"candidate_id": blind["id"], "job_id": job["id"], "status": "SHORTLISTED"},
    )
    assert duplicate.status_code == 409
    assert client.patch(f"/api/recruiter/shortlist/{shortlist_id}", headers=other["headers"], json={"status": "REJECTED"}).status_code == 404
    assert client.delete(f"/api/recruiter/shortlist/{shortlist_id}", headers=other["headers"]).status_code == 404

    updated = client.patch(
        f"/api/recruiter/shortlist/{shortlist_id}", headers=recruiter["headers"], json={"status": "INTERVIEW", "job_id": job["id"]}
    )
    assert updated.status_code == 200, updated.text
    assert updated.json()["status_label"] == "Interview"
    listing = client.get("/api/recruiter/shortlist", headers=recruiter["headers"]).json()
    assert len(listing) == 1
    assert listing[0]["job_title"] == job["title"]

    candidate_notifications = client.get("/api/notifications", headers=candidate["headers"]).json()
    assert any(item["title"] == "Recruiter shortlist update" for item in candidate_notifications)

    # Notes: private to the recruiter, still keyed by anonymous ID.
    note = client.post(
        "/api/recruiter/notes",
        headers=recruiter["headers"],
        json={"candidate_id": blind["id"], "job_id": job["id"], "content": "Strong evidence on FastAPI and Docker."},
    )
    assert note.status_code == 201, note.text
    note_id = note.json()["id"]
    assert note.json()["anonymous_id"] == blind["anonymous_id"]
    assert client.put(f"/api/recruiter/notes/{note_id}", headers=other["headers"], json={"content": "Hijack"}).status_code == 404
    assert client.delete(f"/api/recruiter/notes/{note_id}", headers=other["headers"]).status_code == 404
    edited = client.put(f"/api/recruiter/notes/{note_id}", headers=recruiter["headers"], json={"content": "Strong evidence; schedule technical interview."})
    assert edited.status_code == 200 and "technical interview" in edited.json()["content"]
    assert len(client.get(f"/api/recruiter/notes?candidate_id={blind['id']}", headers=recruiter["headers"]).json()) == 1
    assert client.delete(f"/api/recruiter/notes/{note_id}", headers=recruiter["headers"]).status_code == 200
    assert client.get("/api/recruiter/notes", headers=recruiter["headers"]).json() == []

    overview = client.get("/api/recruiter/overview", headers=recruiter["headers"]).json()
    assert overview["jobs_count"] == 1
    assert overview["candidates_count"] >= 1
    assert overview["shortlisted_count"] == 1
    assert overview["in_interview_count"] == 1
    assert overview["pipeline"]
    assert overview["top_candidates"]
    assert "Shortlist Person" not in str(overview)

    removed = client.delete(f"/api/recruiter/shortlist/{shortlist_id}", headers=recruiter["headers"])
    assert removed.status_code == 200
    assert client.get("/api/recruiter/shortlist", headers=recruiter["headers"]).json() == []

    profile = client.get("/api/recruiter/profile", headers=recruiter["headers"]).json()
    assert profile["company"] == "Test Labs"
    changed = client.put("/api/recruiter/profile", headers=recruiter["headers"], json={"designation": "Head of Talent"})
    assert changed.status_code == 200 and changed.json()["designation"] == "Head of Talent"
    assert client.put("/api/recruiter/profile", headers=recruiter["headers"], json={"full_name": ""}).status_code == 422


def _new_evidence(client, candidate, **overrides):
    payload = {
        "title": "API project",
        "category": "Projects",
        "description": "Built a Python and FastAPI service with Docker and SQLite, including tests, documentation and a working demo.",
        "skills": ["Python", "FastAPI"],
        "external_url": "https://example.com/project",
    }
    payload.update(overrides)
    response = client.post("/api/evidence", headers=candidate["headers"], json=payload)
    assert response.status_code == 201, response.text
    return response.json()


def test_admin_verification_flagging_certificates_and_audit(client, candidate, admin_headers):
    project = _new_evidence(client, candidate)
    cert = _new_evidence(
        client,
        candidate,
        title="Cloud fundamentals certificate",
        category="Certifications",
        description="Completed a cloud fundamentals certificate with modules on Linux, Git and basic networking.",
        skills=["Linux", "Git"],
    )
    client.post(
        f"/api/evidence/{project['id']}/documents",
        headers=candidate["headers"],
        files={"file": ("project-report.pdf", b"%PDF-1.4\nbody\n", "application/pdf")},
    )

    assert client.post(f"/api/admin/evidence/{project['id']}/verify", headers=candidate["headers"], json={"decision": "APPROVED"}).status_code == 403
    assert client.get(f"/api/admin/evidence/{project['id']}", headers=candidate["headers"]).status_code == 403

    pending = client.get("/api/admin/evidence?pending=true", headers=admin_headers).json()
    assert len(pending) == 2
    assert pending[0]["candidate"]["email"] == candidate["email"]
    project_row = next(row for row in pending if row["id"] == project["id"])
    assert any(doc["filename"] == "project-report.pdf" for doc in project_row["documents"])
    document_id = project_row["documents"][0]["id"]
    assert client.get(f"/api/admin/documents/{document_id}/download", headers=candidate["headers"]).status_code == 403
    document_download = client.get(f"/api/admin/documents/{document_id}/download", headers=admin_headers)
    assert document_download.status_code == 200
    assert document_download.content.startswith(b"%PDF")

    approved = client.post(
        f"/api/admin/evidence/{project['id']}/verify",
        headers=admin_headers,
        json={"decision": "APPROVED", "notes": "Document and description are consistent."},
    )
    assert approved.status_code == 200, approved.text
    approved_body = approved.json()
    assert approved_body["verification_status"] == "ADMIN_VERIFIED"
    assert approved_body["reviews"][0]["decision"] == "APPROVED"
    assert approved_body["reviews"][0]["notes"] == "Document and description are consistent."
    assert approved_body["reviews"][0]["admin_name"] == ADMIN_EMAIL

    # Candidate sees the decision and new status.
    evidence_after = client.get(f"/api/evidence/{project['id']}", headers=candidate["headers"]).json()
    assert evidence_after["verification_status"] == "ADMIN_VERIFIED"
    notifications = client.get("/api/notifications", headers=candidate["headers"]).json()
    assert any(n["title"] == "Verification decision" and "Admin-Verified" in n["message"] for n in notifications)

    # Editing verified evidence resets it to Self-Reported, requiring a fresh review.
    edited = client.put(
        f"/api/evidence/{project['id']}", headers=candidate["headers"], json={"title": "API project (revised)"}
    )
    assert edited.status_code == 200
    assert edited.json()["verification_status"] == "SELF_REPORTED"

    # Admin flag/unflag and rejected decisions.
    flagged = client.post(
        f"/api/admin/evidence/{project['id']}/flag",
        headers=admin_headers,
        json={"flagged": True, "reason": "Please upload a clearer supporting document."},
    )
    assert flagged.status_code == 200
    assert flagged.json()["flagged"] is True
    flagged_list = client.get("/api/admin/flagged", headers=admin_headers).json()
    assert [row["id"] for row in flagged_list] == [project["id"]]
    unflag = client.post(f"/api/admin/evidence/{project['id']}/flag", headers=admin_headers, json={"flagged": False})
    assert unflag.json()["flagged"] is False
    assert client.get("/api/admin/flagged", headers=admin_headers).json() == []

    rejected = client.post(
        f"/api/admin/evidence/{cert['id']}/verify",
        headers=admin_headers,
        json={"decision": "REJECTED", "notes": "Certificate number could not be confirmed."},
    )
    assert rejected.status_code == 200
    assert rejected.json()["verification_status"] == "SELF_REPORTED"
    assert rejected.json()["reviews"][0]["decision"] == "REJECTED"

    certs = client.get("/api/admin/certificates", headers=admin_headers).json()
    assert any(row["id"] == cert["id"] for row in certs)
    assert all("reviews" in row for row in certs)

    history = client.get("/api/admin/verifications", headers=admin_headers).json()
    assert len(history) == 2
    assert {row["decision"] for row in history} == {"APPROVED", "REJECTED"}
    assert history[0]["admin_name"] == ADMIN_EMAIL
    assert history[0]["candidate_name"] == "Test Candidate"

    reject_only = client.get("/api/admin/verifications?decision=REJECTED", headers=admin_headers).json()
    assert len(reject_only) == 1 and reject_only[0]["decision"] == "REJECTED"

    logs = client.get("/api/admin/audit-logs", headers=admin_headers).json()
    actions = [row["action"] for row in logs]
    for expected in ["evidence.approved", "evidence.rejected", "evidence.flagged", "evidence.unflagged"]:
        assert expected in actions
    filtered = client.get("/api/admin/audit-logs?action=evidence.", headers=admin_headers).json()
    assert filtered and all("evidence." in row["action"] for row in filtered)
    assert all("actor" in row and "created_at" in row for row in filtered)


def test_admin_user_status_scoring_config_and_notifications(client, candidate, recruiter, admin_headers):
    _new_evidence(client, candidate)
    users = client.get("/api/admin/users", headers=admin_headers).json()
    assert len(users) == 3
    candidate_row = next(row for row in users if row["email"] == candidate["email"])
    assert candidate_row["evidence_count"] == 1
    assert candidate_row["proof_score"] is not None

    filtered = client.get("/api/admin/users?role=candidate&search=candidate", headers=admin_headers).json()
    assert len(filtered) == 1

    admin_me = client.get("/api/auth/me", headers=admin_headers).json()
    assert client.patch(f"/api/admin/users/{admin_me['id']}/status", headers=admin_headers, json={"is_active": False}).status_code == 400

    deactivated = client.patch(
        f"/api/admin/users/{candidate['user']['id']}/status", headers=admin_headers, json={"is_active": False}
    )
    assert deactivated.status_code == 200
    assert deactivated.json()["is_active"] is False
    assert client.get("/api/auth/me", headers=candidate["headers"]).status_code == 403
    assert client.post("/api/auth/login", json={"email": candidate["email"], "password": "Candidate@123"}).status_code == 403
    # A deactivated candidate is removed from the active blind pool.
    pool = client.get("/api/recruiter/candidates", headers=recruiter["headers"]).json()
    assert all(row["id"] != candidate["profile_id"] for row in pool["candidates"])

    reactivated = client.patch(
        f"/api/admin/users/{candidate['user']['id']}/status", headers=admin_headers, json={"is_active": True}
    )
    assert reactivated.status_code == 200
    assert client.post("/api/auth/login", json={"email": candidate["email"], "password": "Candidate@123"}).status_code == 200

    config = client.get("/api/admin/scoring-config", headers=admin_headers)
    assert config.status_code == 200
    assert config.json()["evidence_coverage_weight"] == 30.0

    invalid = client.put(
        "/api/admin/scoring-config",
        headers=admin_headers,
        json={
            "evidence_coverage_weight": 20,
            "skill_relevance_weight": 20,
            "verification_quality_weight": 25,
            "project_depth_weight": 15,
        },
    )
    assert invalid.status_code == 422
    negative = client.put(
        "/api/admin/scoring-config",
        headers=admin_headers,
        json={
            "evidence_coverage_weight": -10,
            "skill_relevance_weight": 60,
            "verification_quality_weight": 35,
            "project_depth_weight": 15,
        },
    )
    assert negative.status_code == 422

    updated = client.put(
        "/api/admin/scoring-config",
        headers=admin_headers,
        json={
            "evidence_coverage_weight": 20,
            "skill_relevance_weight": 35,
            "verification_quality_weight": 30,
            "project_depth_weight": 15,
        },
    )
    assert updated.status_code == 200, updated.text
    assert updated.json()["recalculated_candidates"] >= 1
    assert "recalculated" in updated.json()["message"]

    score = client.get("/api/scoring/me", headers=candidate["headers"]).json()
    assert score["weights"] == {
        "evidence_coverage": 20.0,
        "skill_relevance": 35.0,
        "verification_quality": 30.0,
        "project_depth": 15.0,
    }
    assert score["evidence_coverage"] <= 20
    assert score["skill_relevance"] <= 35
    assert score["verification_quality"] <= 30
    assert score["project_depth"] <= 15
    logs = client.get("/api/admin/audit-logs?action=scoring_config", headers=admin_headers).json()
    assert len(logs) == 1 and logs[0]["details"]["recalculated_candidates"] >= 1

    # Notifications: unread count, mark one read, mark all read, ownership checks.
    inbox = client.get("/api/notifications", headers=candidate["headers"]).json()
    assert len(inbox) >= 3
    unread_before = client.get("/api/notifications/unread-count", headers=candidate["headers"]).json()["count"]
    assert unread_before == len(inbox)
    first_id = inbox[0]["id"]
    assert client.post(f"/api/notifications/{first_id}/read", headers=recruiter["headers"]).status_code == 404
    marked = client.post(f"/api/notifications/{first_id}/read", headers=candidate["headers"])
    assert marked.status_code == 200 and marked.json()["is_read"] is True
    assert client.get("/api/notifications/unread-count", headers=candidate["headers"]).json()["count"] == unread_before - 1
    unread_only = client.get("/api/notifications?unread_only=true", headers=candidate["headers"]).json()
    assert all(item["is_read"] is False for item in unread_only)
    read_all = client.post("/api/notifications/read-all", headers=candidate["headers"])
    assert read_all.status_code == 200
    assert client.get("/api/notifications/unread-count", headers=candidate["headers"]).json()["count"] == 0


def test_admin_overview_and_scoring_config_get(client, candidate, admin_headers):
    _new_evidence(client, candidate)
    overview = client.get("/api/admin/overview", headers=admin_headers).json()
    assert overview["users_total"] == 2
    assert overview["candidates_total"] == 1
    assert overview["admins_total"] == 1
    assert overview["evidence_total"] == 1
    assert overview["pending_evidence"] == 1
    assert overview["recent_audit"]
    assert overview["evidence_total"] == 1
    config = client.get("/api/admin/scoring-config", headers=admin_headers).json()
    assert config["evidence_coverage_weight"] + config["skill_relevance_weight"] + config["verification_quality_weight"] + config["project_depth_weight"] == 100
