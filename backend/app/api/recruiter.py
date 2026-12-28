from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.core.deps import require_recruiter
from app.database.session import get_db
from app.models import (
    CandidateProfile,
    Evidence,
    Job,
    RecruiterNote,
    RecruiterProfile,
    RevealRequest,
    Shortlist,
    User,
)
from app.schemas import (
    MessageOut,
    NoteCreate,
    NoteUpdate,
    RecruiterProfileUpdate,
    RevealRequestCreate,
    ShortlistCreate,
    ShortlistUpdate,
)
from app.services.common import create_notification, get_recruiter_profile, log_audit, notify_admins, utcnow
from app.services.privacy_service import anonymous_id, blind_candidate_payload, get_approved_reveal
from app.services.skills_engine import canonicalize_skill

router = APIRouter(prefix="/api/recruiter", tags=["recruiter"])

STATUS_LABELS = {
    "SHORTLISTED": "Shortlisted",
    "REVIEWING": "Reviewing",
    "INTERVIEW": "Interview",
    "OFFER": "Offer",
    "REJECTED": "Not progressing",
}


def _get_candidate(db: Session, candidate_id: int) -> CandidateProfile:
    candidate = db.get(CandidateProfile, candidate_id)
    if candidate is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Candidate not found.")
    return candidate


def _get_owned_job(db: Session, recruiter: User, job_id: int | None) -> Job | None:
    if job_id is None:
        return None
    job = db.query(Job).filter(Job.id == job_id, Job.recruiter_id == recruiter.id).first()
    if job is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Job not found in your account.")
    return job


def _profile_dict(profile: RecruiterProfile, user: User) -> dict:
    return {
        "id": profile.id,
        "user_id": user.id,
        "email": user.email,
        "full_name": profile.full_name,
        "company": profile.company,
        "designation": profile.designation,
        "phone": profile.phone,
        "created_at": profile.created_at,
        "updated_at": profile.updated_at,
    }


def _reveal_payload(row: RevealRequest, candidate: CandidateProfile, job: Job | None) -> dict:
    return {
        "id": row.id,
        "candidate_id": row.candidate_id,
        "anonymous_id": anonymous_id(candidate),
        "job_id": row.job_id,
        "job_title": job.title if job else None,
        "reason": row.reason,
        "status": row.status,
        "admin_note": row.admin_note,
        "created_at": row.created_at,
        "reviewed_at": row.reviewed_at,
    }


def _shortlist_payload(db: Session, recruiter: User, row: Shortlist) -> dict:
    candidate = _get_candidate(db, row.candidate_id)
    job = db.get(Job, row.job_id) if row.job_id else None
    blind = blind_candidate_payload(db, recruiter.id, candidate)
    return {
        "id": row.id,
        "candidate_id": row.candidate_id,
        "anonymous_id": blind["anonymous_id"],
        "display_name": blind["display_name"],
        "identity_revealed": blind["identity_revealed"],
        "job_id": row.job_id,
        "job_title": job.title if job else None,
        "status": row.status,
        "status_label": STATUS_LABELS.get(row.status, row.status),
        "created_at": row.created_at,
        "updated_at": row.updated_at,
        "candidate": blind,
    }


def _note_payload(db: Session, row: RecruiterNote) -> dict:
    candidate = db.get(CandidateProfile, row.candidate_id)
    job = db.get(Job, row.job_id) if row.job_id else None
    return {
        "id": row.id,
        "candidate_id": row.candidate_id,
        "anonymous_id": anonymous_id(candidate) if candidate else "",
        "job_id": row.job_id,
        "job_title": job.title if job else None,
        "content": row.content,
        "created_at": row.created_at,
        "updated_at": row.updated_at,
    }


@router.get("/profile")
def get_profile(user: User = Depends(require_recruiter), db: Session = Depends(get_db)):
    profile = get_recruiter_profile(db, user)
    return _profile_dict(profile, user)


@router.put("/profile")
def update_profile(
    payload: RecruiterProfileUpdate, user: User = Depends(require_recruiter), db: Session = Depends(get_db)
):
    profile = get_recruiter_profile(db, user)
    updates = payload.model_dump(exclude_unset=True)
    if "full_name" in updates and not (updates["full_name"] or "").strip():
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Full name cannot be empty.")
    for field, value in updates.items():
        if value is not None:
            setattr(profile, field, value.strip())
    log_audit(db, user, "recruiter.profile_updated", "recruiter_profile", profile.id, {"fields": sorted(updates.keys())})
    db.commit()
    db.refresh(profile)
    return _profile_dict(profile, user)


@router.get("/overview")
def recruiter_overview(user: User = Depends(require_recruiter), db: Session = Depends(get_db)):
    jobs = db.query(Job).filter(Job.recruiter_id == user.id).order_by(Job.created_at.desc()).all()
    candidates = (
        db.query(CandidateProfile)
        .join(User, User.id == CandidateProfile.user_id)
        .filter(User.is_active.is_(True))
        .all()
    )
    shortlists = db.query(Shortlist).filter(Shortlist.recruiter_id == user.id).all()
    pending_reveals = (
        db.query(RevealRequest)
        .filter(RevealRequest.recruiter_id == user.id, RevealRequest.status == "PENDING")
        .count()
    )
    approved_reveals = (
        db.query(RevealRequest)
        .filter(RevealRequest.recruiter_id == user.id, RevealRequest.status == "APPROVED")
        .count()
    )
    blind_rows = [blind_candidate_payload(db, user.id, candidate) for candidate in candidates]
    blind_rows.sort(key=lambda row: (-row["score"]["overall"], row["anonymous_id"]))
    pipeline: dict[str, int] = {key: 0 for key in STATUS_LABELS}
    for row in shortlists:
        pipeline[row.status] = pipeline.get(row.status, 0) + 1
    return {
        "jobs_count": len(jobs),
        "candidates_count": len(candidates),
        "shortlisted_count": len(shortlists),
        "in_interview_count": pipeline.get("INTERVIEW", 0) + pipeline.get("OFFER", 0),
        "pending_reveal_requests": pending_reveals,
        "approved_reveal_requests": approved_reveals,
        "average_score": round(sum(row["score"]["overall"] for row in blind_rows) / len(blind_rows), 1) if blind_rows else 0,
        "pipeline": [{"status": key, "label": STATUS_LABELS[key], "count": count} for key, count in pipeline.items()],
        "skill_demand": _skill_demand(jobs),
        "top_candidates": blind_rows[:4],
        "recent_jobs": [
            {"id": job.id, "title": job.title, "company": job.company, "required_skills": job.required_skills, "created_at": job.created_at}
            for job in jobs[:4]
        ],
        "blind_hiring_note": "Candidate identities are hidden by default. An administrator must approve each reveal request.",
    }


def _skill_demand(jobs: list[Job]) -> list[dict]:
    counts: dict[str, int] = {}
    for job in jobs:
        for skill in job.required_skills or []:
            name, _ = canonicalize_skill(skill)
            counts[name] = counts.get(name, 0) + 1
    ordered = sorted(counts.items(), key=lambda pair: (-pair[1], pair[0]))[:8]
    return [{"skill": name, "jobs": count} for name, count in ordered]


@router.get("/candidates")
def candidate_pool(
    search: str = Query(default=""),
    skill: str = Query(default=""),
    verification: str = Query(default=""),
    min_score: float = Query(default=0.0, ge=0, le=100),
    sort: str = Query(default="score"),
    user: User = Depends(require_recruiter),
    db: Session = Depends(get_db),
):
    candidates = (
        db.query(CandidateProfile)
        .join(User, User.id == CandidateProfile.user_id)
        .filter(User.is_active.is_(True))
        .all()
    )
    search_term = search.strip().lower()
    skill_term = canonicalize_skill(skill)[0].lower() if skill.strip() else ""
    rows: list[dict] = []
    for candidate in candidates:
        payload = blind_candidate_payload(db, user.id, candidate)
        if min_score and payload["score"]["overall"] < min_score:
            continue
        if skill_term:
            names = [item["name"].lower() for item in payload["skills"]]
            evidence_skills = [name.lower() for item in payload["evidence"] for name in item["skills"]]
            if skill_term not in names and skill_term not in evidence_skills:
                continue
        if verification:
            statuses = [item["verification_status"] for item in payload["evidence"]]
            if verification == "ANY_VERIFIED":
                if "ADMIN_VERIFIED" not in statuses:
                    continue
            elif verification in {"SELF_REPORTED", "AI_INFERRED", "ADMIN_VERIFIED"}:
                if verification not in statuses:
                    continue
        if search_term:
            haystack_parts = [
                payload["anonymous_id"],
                " ".join(item["name"] for item in payload["skills"]),
                " ".join(item["title"] for item in payload["evidence"]),
                " ".join(item["description"] for item in payload["evidence"]),
            ]
            if payload["identity_revealed"] and payload["identity"]:
                haystack_parts.append(payload["identity"]["full_name"])
                haystack_parts.append(payload["identity"]["headline"])
            if search_term not in " ".join(haystack_parts).lower():
                continue
        rows.append(payload)
    if sort == "recent":
        rows.sort(key=lambda row: -row["id"])
    else:
        rows.sort(key=lambda row: (-row["score"]["overall"], row["anonymous_id"]))
    return {"total": len(rows), "candidates": rows}


@router.get("/candidates/compare")
def compare_candidates(
    ids: str = Query(..., description="Comma-separated candidate IDs (2 to 4)"),
    user: User = Depends(require_recruiter),
    db: Session = Depends(get_db),
):
    try:
        candidate_ids: list[int] = []
        for part in ids.split(","):
            value = int(part.strip())
            if value not in candidate_ids:
                candidate_ids.append(value)
    except ValueError:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Candidate IDs must be integers.") from None
    if len(candidate_ids) < 2 or len(candidate_ids) > 4:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Select between 2 and 4 candidates to compare."
        )
    payloads = [blind_candidate_payload(db, user.id, _get_candidate(db, cid)) for cid in candidate_ids]
    skill_names: list[str] = []
    for payload in payloads:
        for item in payload["skills"]:
            if item["name"] not in skill_names:
                skill_names.append(item["name"])
    matrix = []
    for name in sorted(skill_names):
        row = {"skill": name, "candidates": []}
        for payload in payloads:
            match = next((item for item in payload["skills"] if item["name"] == name), None)
            row["candidates"].append(
                {
                    "candidate_id": payload["id"],
                    "anonymous_id": payload["anonymous_id"],
                    "has_skill": match is not None,
                    "source": match["source"] if match else None,
                    "confidence": match["confidence"] if match else 0,
                }
            )
        matrix.append(row)
    return {"candidates": payloads, "skill_matrix": matrix, "blind_note": payloads[0]["blind_note"] if payloads else ""}


@router.get("/candidates/{candidate_id}")
def candidate_detail(candidate_id: int, user: User = Depends(require_recruiter), db: Session = Depends(get_db)):
    candidate = _get_candidate(db, candidate_id)
    payload = blind_candidate_payload(db, user.id, candidate)
    reveal = (
        db.query(RevealRequest)
        .filter(RevealRequest.recruiter_id == user.id, RevealRequest.candidate_id == candidate_id)
        .order_by(RevealRequest.created_at.desc())
        .first()
    )
    payload["reveal_status"] = reveal.status if reveal else None
    payload["reveal_request_id"] = reveal.id if reveal else None
    return payload


@router.post("/reveal-requests", status_code=status.HTTP_201_CREATED)
def create_reveal_request(
    payload: RevealRequestCreate, user: User = Depends(require_recruiter), db: Session = Depends(get_db)
):
    candidate = _get_candidate(db, payload.candidate_id)
    job = _get_owned_job(db, user, payload.job_id)
    if get_approved_reveal(db, user.id, candidate.id):
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Identity is already revealed for this candidate.")
    pending = (
        db.query(RevealRequest)
        .filter(
            RevealRequest.recruiter_id == user.id,
            RevealRequest.candidate_id == candidate.id,
            RevealRequest.status == "PENDING",
        )
        .first()
    )
    if pending:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="A reveal request is already pending for this candidate.")
    request = RevealRequest(
        recruiter_id=user.id,
        candidate_id=candidate.id,
        job_id=job.id if job else None,
        reason=payload.reason.strip(),
        status="PENDING",
    )
    db.add(request)
    db.flush()
    anon = anonymous_id(candidate)
    notify_admins(
        db,
        "New identity reveal request",
        f"A recruiter requested to reveal {anon} for a hiring decision. Review it in Reveal Requests.",
        "reveal",
        "/admin/reveal-requests",
    )
    create_notification(
        db,
        candidate.user_id,
        "Identity reveal requested",
        "A recruiter requested access to your identity for a hiring process. An administrator must approve it before any details are shared.",
        "info",
        "/candidate/notifications",
    )
    log_audit(
        db, user, "reveal.requested", "reveal_request", request.id, {"candidate_id": candidate.id, "job_id": request.job_id}
    )
    db.commit()
    db.refresh(request)
    return _reveal_payload(request, candidate, job)


@router.get("/reveal-requests")
def list_reveal_requests(user: User = Depends(require_recruiter), db: Session = Depends(get_db)):
    rows = (
        db.query(RevealRequest)
        .filter(RevealRequest.recruiter_id == user.id)
        .order_by(RevealRequest.created_at.desc())
        .all()
    )
    result = []
    for row in rows:
        candidate = db.get(CandidateProfile, row.candidate_id)
        job = db.get(Job, row.job_id) if row.job_id else None
        if candidate:
            result.append(_reveal_payload(row, candidate, job))
    return result


@router.get("/shortlist")
def list_shortlist(user: User = Depends(require_recruiter), db: Session = Depends(get_db)):
    rows = (
        db.query(Shortlist)
        .filter(Shortlist.recruiter_id == user.id)
        .order_by(Shortlist.updated_at.desc())
        .all()
    )
    return [_shortlist_payload(db, user, row) for row in rows]


@router.post("/shortlist", status_code=status.HTTP_201_CREATED)
def add_to_shortlist(payload: ShortlistCreate, user: User = Depends(require_recruiter), db: Session = Depends(get_db)):
    candidate = _get_candidate(db, payload.candidate_id)
    job = _get_owned_job(db, user, payload.job_id)
    existing = (
        db.query(Shortlist)
        .filter(
            Shortlist.recruiter_id == user.id,
            Shortlist.candidate_id == candidate.id,
            Shortlist.job_id == (job.id if job else None),
        )
        .first()
    )
    if existing:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="This candidate is already on your shortlist for this job.")
    row = Shortlist(
        recruiter_id=user.id,
        candidate_id=candidate.id,
        job_id=job.id if job else None,
        status=payload.status,
    )
    db.add(row)
    db.flush()
    job_text = f" for '{job.title}'" if job else ""
    create_notification(
        db,
        candidate.user_id,
        "Recruiter shortlist update",
        f"A recruiter added your anonymous profile to a shortlist{job_text}. Your identity stays hidden unless you approve a reveal through an administrator.",
        "success",
        "/candidate/notifications",
    )
    log_audit(db, user, "shortlist.added", "shortlist", row.id, {"candidate_id": candidate.id, "job_id": row.job_id})
    db.commit()
    db.refresh(row)
    return _shortlist_payload(db, user, row)


@router.patch("/shortlist/{shortlist_id}")
def update_shortlist(
    shortlist_id: int, payload: ShortlistUpdate, user: User = Depends(require_recruiter), db: Session = Depends(get_db)
):
    row = db.query(Shortlist).filter(Shortlist.id == shortlist_id, Shortlist.recruiter_id == user.id).first()
    if row is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Shortlist entry not found.")
    new_job_id = payload.job_id
    job = _get_owned_job(db, user, new_job_id) if new_job_id is not None else None
    duplicate = (
        db.query(Shortlist)
        .filter(
            Shortlist.recruiter_id == user.id,
            Shortlist.candidate_id == row.candidate_id,
            Shortlist.job_id == (job.id if job else None),
            Shortlist.id != row.id,
        )
        .first()
    )
    if duplicate:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Another shortlist entry already uses this job.")
    row.status = payload.status
    row.job_id = job.id if job else None
    candidate = _get_candidate(db, row.candidate_id)
    job_text = f" for '{job.title}'" if job else ""
    create_notification(
        db,
        candidate.user_id,
        "Recruiter shortlist update",
        f"Your shortlist status changed to '{STATUS_LABELS.get(payload.status, payload.status)}'{job_text}.",
        "info",
        "/candidate/notifications",
    )
    log_audit(db, user, "shortlist.updated", "shortlist", row.id, {"status": payload.status, "job_id": row.job_id})
    db.commit()
    db.refresh(row)
    return _shortlist_payload(db, user, row)


@router.delete("/shortlist/{shortlist_id}", response_model=MessageOut)
def remove_from_shortlist(shortlist_id: int, user: User = Depends(require_recruiter), db: Session = Depends(get_db)):
    row = db.query(Shortlist).filter(Shortlist.id == shortlist_id, Shortlist.recruiter_id == user.id).first()
    if row is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Shortlist entry not found.")
    log_audit(db, user, "shortlist.removed", "shortlist", row.id, {"candidate_id": row.candidate_id, "job_id": row.job_id})
    db.delete(row)
    db.commit()
    return {"message": "Candidate removed from the shortlist."}


@router.get("/notes")
def list_notes(
    candidate_id: int | None = Query(default=None), user: User = Depends(require_recruiter), db: Session = Depends(get_db)
):
    query = db.query(RecruiterNote).filter(RecruiterNote.recruiter_id == user.id)
    if candidate_id is not None:
        query = query.filter(RecruiterNote.candidate_id == candidate_id)
    rows = query.order_by(RecruiterNote.updated_at.desc()).all()
    return [_note_payload(db, row) for row in rows]


@router.post("/notes", status_code=status.HTTP_201_CREATED)
def create_note(payload: NoteCreate, user: User = Depends(require_recruiter), db: Session = Depends(get_db)):
    candidate = _get_candidate(db, payload.candidate_id)
    job = _get_owned_job(db, user, payload.job_id)
    note = RecruiterNote(
        recruiter_id=user.id,
        candidate_id=candidate.id,
        job_id=job.id if job else None,
        content=payload.content.strip(),
    )
    db.add(note)
    db.flush()
    log_audit(db, user, "note.created", "recruiter_note", note.id, {"candidate_id": candidate.id})
    db.commit()
    db.refresh(note)
    return _note_payload(db, note)


@router.put("/notes/{note_id}")
def update_note(note_id: int, payload: NoteUpdate, user: User = Depends(require_recruiter), db: Session = Depends(get_db)):
    note = db.query(RecruiterNote).filter(RecruiterNote.id == note_id, RecruiterNote.recruiter_id == user.id).first()
    if note is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Note not found.")
    note.content = payload.content.strip()
    log_audit(db, user, "note.updated", "recruiter_note", note.id, {"candidate_id": note.candidate_id})
    db.commit()
    db.refresh(note)
    return _note_payload(db, note)


@router.delete("/notes/{note_id}", response_model=MessageOut)
def delete_note(note_id: int, user: User = Depends(require_recruiter), db: Session = Depends(get_db)):
    note = db.query(RecruiterNote).filter(RecruiterNote.id == note_id, RecruiterNote.recruiter_id == user.id).first()
    if note is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Note not found.")
    log_audit(db, user, "note.deleted", "recruiter_note", note.id, {"candidate_id": note.candidate_id})
    db.delete(note)
    db.commit()
    return {"message": "Note deleted."}
