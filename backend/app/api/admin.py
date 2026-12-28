from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import FileResponse
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.deps import require_admin
from app.database.session import get_db
from app.models import (
    AuditLog,
    CandidateProfile,
    Evidence,
    EvidenceDocument,
    Job,
    RecruiterProfile,
    RevealRequest,
    Score,
    ScoringConfig,
    User,
    VerificationReview,
)
from app.schemas import (
    FlagUpdate,
    RevealReview,
    ScoringConfigOut,
    ScoringConfigUpdate,
    UserStatusUpdate,
    VerificationDecision,
)
from app.services.common import (
    create_notification,
    evidence_to_dict,
    log_audit,
    notify_admins,
    profile_completion,
    utcnow,
)
from app.services.privacy_service import anonymous_id, blind_candidate_payload
from app.services.scoring_service import compute_all_scores, compute_score, get_or_create_config
from app.services.skills_engine import canonicalize_skill

router = APIRouter(prefix="/api/admin", tags=["admin"])

REVIEW_DECISIONS = {"APPROVED", "REJECTED"}


def _evidence_admin_payload(db: Session, evidence: Evidence) -> dict:
    candidate = evidence.candidate or db.get(CandidateProfile, evidence.candidate_id)
    user = db.get(User, candidate.user_id) if candidate else None
    payload = evidence_to_dict(evidence)
    payload["candidate"] = (
        {
            "id": candidate.id,
            "public_id": candidate.public_id,
            "full_name": candidate.full_name,
            "email": user.email if user else "",
            "headline": candidate.headline,
            "education": candidate.education,
            "department": candidate.department,
        }
        if candidate
        else None
    )
    reviews = (
        db.query(VerificationReview)
        .filter(VerificationReview.evidence_id == evidence.id)
        .order_by(VerificationReview.created_at.desc())
        .all()
    )
    review_items = []
    for review in reviews:
        admin = db.get(User, review.admin_id)
        review_items.append(
            {
                "id": review.id,
                "decision": review.decision,
                "notes": review.notes,
                "created_at": review.created_at,
                "admin_id": review.admin_id,
                "admin_name": admin.email if admin else "Former administrator",
            }
        )
    payload["reviews"] = review_items
    return payload


def _user_admin_payload(db: Session, user: User) -> dict:
    data = {
        "id": user.id,
        "email": user.email,
        "role": user.role,
        "is_active": user.is_active,
        "created_at": user.created_at,
        "full_name": "",
        "company": "",
        "public_id": None,
        "profile_completion": None,
        "evidence_count": 0,
        "proof_score": None,
    }
    if user.role == "candidate" and user.candidate_profile:
        profile = user.candidate_profile
        score = db.query(Score).filter(Score.candidate_id == profile.id).first()
        data.update(
            {
                "full_name": profile.full_name,
                "public_id": profile.public_id,
                "profile_completion": profile_completion(profile),
                "evidence_count": db.query(Evidence).filter(Evidence.candidate_id == profile.id).count(),
                "proof_score": score.overall if score else None,
            }
        )
    elif user.role == "recruiter" and user.recruiter_profile:
        data.update({"full_name": user.recruiter_profile.full_name, "company": user.recruiter_profile.company})
    return data


def _reveal_admin_payload(db: Session, row: RevealRequest) -> dict:
    recruiter = db.get(User, row.recruiter_id)
    recruiter_profile = db.query(RecruiterProfile).filter(RecruiterProfile.user_id == row.recruiter_id).first()
    candidate = db.get(CandidateProfile, row.candidate_id)
    job = db.get(Job, row.job_id) if row.job_id else None
    reviewer = db.get(User, row.reviewed_by) if row.reviewed_by else None
    return {
        "id": row.id,
        "status": row.status,
        "reason": row.reason,
        "admin_note": row.admin_note,
        "created_at": row.created_at,
        "reviewed_at": row.reviewed_at,
        "reviewed_by_name": reviewer.email if reviewer else None,
        "recruiter": {
            "id": recruiter.id if recruiter else None,
            "full_name": recruiter_profile.full_name if recruiter_profile else "",
            "company": recruiter_profile.company if recruiter_profile else "",
            "email": recruiter.email if recruiter else "",
        },
        "candidate": {
            "id": candidate.id,
            "public_id": candidate.public_id,
            "anonymous_id": anonymous_id(candidate),
            "full_name": candidate.full_name,
            "email": candidate.user.email if candidate and candidate.user else "",
        }
        if candidate
        else None,
        "job": {"id": job.id, "title": job.title} if job else None,
    }


@router.get("/overview")
def admin_overview(user: User = Depends(require_admin), db: Session = Depends(get_db)):
    users = db.query(User).all()
    evidence_rows = db.query(Evidence).all()
    reviewed_ids = {row.evidence_id for row in db.query(VerificationReview).all()}
    pending_evidence = [item for item in evidence_rows if item.id not in reviewed_ids]
    flagged_count = sum(1 for item in evidence_rows if item.flagged)
    scores = db.query(Score).all()
    recent_logs = db.query(AuditLog).order_by(AuditLog.created_at.desc(), AuditLog.id.desc()).limit(8).all()
    pending_reveals = db.query(RevealRequest).filter(RevealRequest.status == "PENDING").count()
    recent_audit = []
    for entry in recent_logs:
        actor = db.get(User, entry.actor_id) if entry.actor_id else None
        recent_audit.append(
            {
                "id": entry.id,
                "actor": actor.email if actor else "system",
                "actor_role": entry.actor_role,
                "action": entry.action,
                "target_type": entry.target_type,
                "target_id": entry.target_id,
                "created_at": entry.created_at,
            }
        )
    return {
        "users_total": len(users),
        "candidates_total": sum(1 for item in users if item.role == "candidate"),
        "recruiters_total": sum(1 for item in users if item.role == "recruiter"),
        "admins_total": sum(1 for item in users if item.role == "admin"),
        "active_users": sum(1 for item in users if item.is_active),
        "inactive_users": sum(1 for item in users if not item.is_active),
        "evidence_total": len(evidence_rows),
        "pending_evidence": len(pending_evidence),
        "flagged_evidence": flagged_count,
        "admin_verified_evidence": sum(1 for item in evidence_rows if item.verification_status == "ADMIN_VERIFIED"),
        "pending_reveal_requests": pending_reveals,
        "average_score": round(sum(score.overall for score in scores) / len(scores), 1) if scores else 0,
        "recent_audit": recent_audit,
    }


@router.get("/users")
def list_users(
    role: str = Query(default=""),
    search: str = Query(default=""),
    status_filter: str = Query(default="", alias="status"),
    user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    query = db.query(User)
    if role:
        query = query.filter(User.role == role)
    if status_filter == "active":
        query = query.filter(User.is_active.is_(True))
    elif status_filter == "inactive":
        query = query.filter(User.is_active.is_(False))
    users = query.order_by(User.created_at.desc()).all()
    rows = [_user_admin_payload(db, item) for item in users]
    term = search.strip().lower()
    if term:
        rows = [
            row
            for row in rows
            if term in row["email"].lower()
            or term in (row["full_name"] or "").lower()
            or term in (row["public_id"] or "").lower()
            or term in (row["company"] or "").lower()
        ]
    return rows


@router.patch("/users/{user_id}/status")
def update_user_status(
    user_id: int, payload: UserStatusUpdate, user: User = Depends(require_admin), db: Session = Depends(get_db)
):
    target = db.get(User, user_id)
    if target is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found.")
    if target.id == user.id and not payload.is_active:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="You cannot deactivate your own administrator account.")
    target.is_active = payload.is_active
    log_audit(
        db, user, "user.activated" if payload.is_active else "user.deactivated", "user", target.id, {"email": target.email, "role": target.role}
    )
    create_notification(
        db,
        target.id,
        "Account reactivated" if payload.is_active else "Account deactivated",
        "An administrator reactivated your account." if payload.is_active else "An administrator deactivated your account. Contact support for a review.",
        "success" if payload.is_active else "warning",
        "",
    )
    db.commit()
    return _user_admin_payload(db, target)


@router.get("/evidence")
def list_evidence(
    verification_status: str = Query(default=""),
    category: str = Query(default=""),
    flagged: bool | None = Query(default=None),
    pending: bool = Query(default=False),
    user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    query = db.query(Evidence)
    if verification_status:
        query = query.filter(Evidence.verification_status == verification_status)
    if category:
        query = query.filter(Evidence.category == category)
    if flagged is not None:
        query = query.filter(Evidence.flagged.is_(flagged))
    rows = query.order_by(Evidence.created_at.desc()).all()
    if pending:
        reviewed_ids = {row.evidence_id for row in db.query(VerificationReview).all()}
        rows = [row for row in rows if row.id not in reviewed_ids]
    return [_evidence_admin_payload(db, row) for row in rows]


@router.get("/evidence/{evidence_id}")
def get_evidence(evidence_id: int, user: User = Depends(require_admin), db: Session = Depends(get_db)):
    evidence = db.get(Evidence, evidence_id)
    if evidence is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Evidence not found.")
    return _evidence_admin_payload(db, evidence)


@router.post("/evidence/{evidence_id}/verify")
def verify_evidence(
    evidence_id: int, payload: VerificationDecision, user: User = Depends(require_admin), db: Session = Depends(get_db)
):
    evidence = db.get(Evidence, evidence_id)
    if evidence is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Evidence not found.")
    if payload.decision == "APPROVED":
        evidence.verification_status = "ADMIN_VERIFIED"
        evidence.flagged = False
        evidence.flag_reason = ""
        decision_text = "approved and marked Admin-Verified"
    else:
        # Rejected evidence returns to the strongest unverified label that fits its source.
        evidence.verification_status = "AI_INFERRED" if evidence.source == "github" else "SELF_REPORTED"
        decision_text = "rejected. It is no longer Admin-Verified"
    review = VerificationReview(
        evidence_id=evidence.id,
        admin_id=user.id,
        decision=payload.decision,
        notes=(payload.notes or "").strip(),
    )
    db.add(review)
    db.flush()
    candidate = evidence.candidate or db.get(CandidateProfile, evidence.candidate_id)
    compute_score(db, candidate, record_history=True, commit=False)
    note_text = f" Reviewer note: {payload.notes.strip()}" if payload.notes.strip() else ""
    create_notification(
        db,
        candidate.user_id,
        "Verification decision",
        f"Your evidence '{evidence.title}' was {decision_text}.{note_text}",
        "success" if payload.decision == "APPROVED" else "warning",
        "/candidate/evidence",
    )
    log_audit(
        db,
        user,
        "evidence.approved" if payload.decision == "APPROVED" else "evidence.rejected",
        "evidence",
        evidence.id,
        {"title": evidence.title, "candidate_id": candidate.id, "new_status": evidence.verification_status, "notes": payload.notes},
    )
    db.commit()
    db.refresh(evidence)
    return _evidence_admin_payload(db, evidence)


@router.post("/evidence/{evidence_id}/flag")
def flag_evidence(
    evidence_id: int, payload: FlagUpdate, user: User = Depends(require_admin), db: Session = Depends(get_db)
):
    evidence = db.get(Evidence, evidence_id)
    if evidence is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Evidence not found.")
    candidate = evidence.candidate or db.get(CandidateProfile, evidence.candidate_id)
    evidence.flagged = payload.flagged
    evidence.flag_reason = (payload.reason.strip() or ("Flagged by an administrator for review." if payload.flagged else "")) if payload.flagged else ""
    revoked = False
    if payload.flagged and evidence.verification_status == "ADMIN_VERIFIED":
        evidence.verification_status = "SELF_REPORTED"
        revoked = True
    db.flush()
    compute_score(db, candidate, record_history=True, commit=False)
    if payload.flagged:
        create_notification(
            db,
            candidate.user_id,
            "Evidence flagged for review",
            f"Your evidence '{evidence.title}' was flagged by an administrator: {evidence.flag_reason}",
            "warning",
            "/candidate/evidence",
        )
    else:
        create_notification(
            db, candidate.user_id, "Evidence flag removed", f"The flag on '{evidence.title}' was removed after review.", "info", "/candidate/evidence"
        )
    log_audit(
        db,
        user,
        "evidence.flagged" if payload.flagged else "evidence.unflagged",
        "evidence",
        evidence.id,
        {"reason": evidence.flag_reason, "verification_revoked": revoked},
    )
    db.commit()
    db.refresh(evidence)
    return _evidence_admin_payload(db, evidence)


@router.get("/certificates")
def list_certificates(user: User = Depends(require_admin), db: Session = Depends(get_db)):
    rows = (
        db.query(Evidence)
        .filter(or_(Evidence.category == "Certifications", Evidence.title.ilike("%certif%")))
        .order_by(Evidence.created_at.desc())
        .all()
    )
    return [_evidence_admin_payload(db, row) for row in rows]


@router.get("/flagged")
def list_flagged(user: User = Depends(require_admin), db: Session = Depends(get_db)):
    rows = db.query(Evidence).filter(Evidence.flagged.is_(True)).order_by(Evidence.updated_at.desc()).all()
    return [_evidence_admin_payload(db, row) for row in rows]


@router.get("/verifications")
def verification_history(
    decision: str = Query(default=""),
    limit: int = Query(default=150, ge=1, le=500),
    user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    query = (
        db.query(VerificationReview, Evidence, CandidateProfile)
        .join(Evidence, Evidence.id == VerificationReview.evidence_id)
        .join(CandidateProfile, CandidateProfile.id == Evidence.candidate_id)
    )
    if decision:
        query = query.filter(VerificationReview.decision == decision)
    rows = query.order_by(VerificationReview.created_at.desc(), VerificationReview.id.desc()).limit(limit).all()
    result = []
    for review, evidence, candidate in rows:
        admin = db.get(User, review.admin_id)
        result.append(
            {
                "id": review.id,
                "evidence_id": evidence.id,
                "evidence_title": evidence.title,
                "evidence_category": evidence.category,
                "decision": review.decision,
                "notes": review.notes,
                "created_at": review.created_at,
                "admin_id": review.admin_id,
                "admin_name": admin.email if admin else "Former administrator",
                "candidate_id": candidate.id,
                "candidate_public_id": candidate.public_id,
                "candidate_name": candidate.full_name,
                "current_verification_status": evidence.verification_status,
            }
        )
    return result


@router.get("/scoring-config", response_model=ScoringConfigOut)
def get_scoring_config(user: User = Depends(require_admin), db: Session = Depends(get_db)):
    config = get_or_create_config(db)
    db.commit()
    return config


@router.put("/scoring-config")
def update_scoring_config(
    payload: ScoringConfigUpdate, user: User = Depends(require_admin), db: Session = Depends(get_db)
):
    total = (
        payload.evidence_coverage_weight
        + payload.skill_relevance_weight
        + payload.verification_quality_weight
        + payload.project_depth_weight
    )
    if abs(total - 100.0) > 0.01:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Scoring weights must add up to 100. Current total: {total:g}.",
        )
    config = get_or_create_config(db)
    config.evidence_coverage_weight = payload.evidence_coverage_weight
    config.skill_relevance_weight = payload.skill_relevance_weight
    config.verification_quality_weight = payload.verification_quality_weight
    config.project_depth_weight = payload.project_depth_weight
    config.updated_by = user.id
    config.updated_at = utcnow()
    db.flush()
    recalculated = compute_all_scores(db)
    log_audit(
        db,
        user,
        "scoring_config.updated",
        "scoring_config",
        config.id,
        {
            "weights": {
                "evidence_coverage": config.evidence_coverage_weight,
                "skill_relevance": config.skill_relevance_weight,
                "verification_quality": config.verification_quality_weight,
                "project_depth": config.project_depth_weight,
            },
            "recalculated_candidates": recalculated,
        },
    )
    db.commit()
    db.refresh(config)
    return {
        "evidence_coverage_weight": config.evidence_coverage_weight,
        "skill_relevance_weight": config.skill_relevance_weight,
        "verification_quality_weight": config.verification_quality_weight,
        "project_depth_weight": config.project_depth_weight,
        "updated_at": config.updated_at,
        "recalculated_candidates": recalculated,
        "message": f"Scoring weights saved and {recalculated} candidate score(s) recalculated.",
    }


@router.get("/audit-logs")
def audit_logs(
    action: str = Query(default=""),
    actor_role: str = Query(default=""),
    limit: int = Query(default=200, ge=1, le=500),
    user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    query = db.query(AuditLog)
    if action:
        query = query.filter(AuditLog.action.ilike(f"%{action.strip()}%"))
    if actor_role:
        query = query.filter(AuditLog.actor_role == actor_role)
    rows = query.order_by(AuditLog.created_at.desc(), AuditLog.id.desc()).limit(limit).all()
    result = []
    for entry in rows:
        actor = db.get(User, entry.actor_id) if entry.actor_id else None
        target_label = ""
        if entry.target_type == "evidence" and entry.target_id:
            target_evidence = db.get(Evidence, entry.target_id)
            target_label = target_evidence.title if target_evidence else f"evidence #{entry.target_id}"
        elif entry.target_type == "user" and entry.target_id:
            target_user = db.get(User, entry.target_id)
            target_label = target_user.email if target_user else f"user #{entry.target_id}"
        elif entry.target_type == "job" and entry.target_id:
            target_job = db.get(Job, entry.target_id)
            target_label = target_job.title if target_job else f"job #{entry.target_id}"
        result.append(
            {
                "id": entry.id,
                "actor_id": entry.actor_id,
                "actor": actor.email if actor else "system",
                "actor_role": entry.actor_role,
                "action": entry.action,
                "target_type": entry.target_type,
                "target_id": entry.target_id,
                "target_label": target_label,
                "details": entry.details,
                "created_at": entry.created_at,
            }
        )
    return result


@router.get("/reveal-requests")
def list_reveal_requests(
    status_filter: str = Query(default="", alias="status"),
    user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    query = db.query(RevealRequest)
    if status_filter:
        query = query.filter(RevealRequest.status == status_filter)
    rows = query.order_by(RevealRequest.created_at.desc()).all()
    return [_reveal_admin_payload(db, row) for row in rows]


@router.post("/reveal-requests/{request_id}/review")
def review_reveal_request(
    request_id: int, payload: RevealReview, user: User = Depends(require_admin), db: Session = Depends(get_db)
):
    row = db.get(RevealRequest, request_id)
    if row is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Reveal request not found.")
    if row.status != "PENDING":
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="This reveal request has already been reviewed.")
    row.status = payload.decision
    row.reviewed_by = user.id
    row.reviewed_at = utcnow()
    row.admin_note = (payload.admin_note or "").strip()
    candidate = db.get(CandidateProfile, row.candidate_id)
    job = db.get(Job, row.job_id) if row.job_id else None
    job_text = f" for '{job.title}'" if job else ""
    decision_text = "approved" if payload.decision == "APPROVED" else "rejected"
    note_text = f" Administrator note: {row.admin_note}" if row.admin_note else ""
    create_notification(
        db,
        row.recruiter_id,
        f"Identity reveal request {decision_text}",
        f"Your identity reveal request for {anonymous_id(candidate) if candidate else 'the candidate'}{job_text} was {decision_text}.{note_text}",
        "success" if payload.decision == "APPROVED" else "warning",
        f"/recruiter/candidates/{row.candidate_id}",
    )
    if candidate:
        create_notification(
            db,
            candidate.user_id,
            f"Identity reveal request {decision_text}",
            (
                f"An administrator approved a recruiter's request to view your identity{job_text}. The recruiter can now see your profile details."
                if payload.decision == "APPROVED"
                else f"An administrator rejected a recruiter's request to view your identity{job_text}. Your identity stays hidden."
            )
            + note_text,
            "info",
            "/candidate/notifications",
        )
    log_audit(
        db,
        user,
        "reveal.approved" if payload.decision == "APPROVED" else "reveal.rejected",
        "reveal_request",
        row.id,
        {"recruiter_id": row.recruiter_id, "candidate_id": row.candidate_id, "admin_note": row.admin_note},
    )
    db.commit()
    db.refresh(row)
    return _reveal_admin_payload(db, row)


@router.get("/documents/{document_id}/download")
def admin_download_document(document_id: int, user: User = Depends(require_admin), db: Session = Depends(get_db)):
    """Administrators can open uploaded evidence documents during review."""
    document = db.get(EvidenceDocument, document_id)
    if document is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found.")
    target = (settings.upload_path / document.stored_name).resolve()
    base = settings.upload_path.resolve()
    if base not in target.parents or not target.exists():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document file is missing from storage.")
    evidence = db.get(Evidence, document.evidence_id)
    log_audit(
        db, user, "evidence.document_viewed", "evidence", document.evidence_id,
        {"document_id": document.id, "filename": document.filename, "candidate_id": evidence.candidate_id if evidence else None},
        commit=True,
    )
    return FileResponse(path=str(target), filename=document.filename, media_type=document.content_type or "application/octet-stream")
