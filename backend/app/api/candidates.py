from pathlib import Path

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.deps import require_candidate
from app.database.session import get_db
from app.models import Evidence, GitHubRepository, Notification, Score, User
from app.schemas import CandidateProfileOut, CandidateProfileUpdate, MessageOut
from app.services.ai_service import run_ai_analysis
from app.services.common import (
    candidate_profile_dict,
    create_notification,
    get_candidate_profile,
    log_audit,
    profile_completion,
)
from app.services.files import (
    RESUME_EXTENSIONS,
    UploadError,
    delete_stored_file,
    extract_resume_text,
    safe_filename,
    save_file,
    validate_upload,
)
from app.services.scoring_service import compute_score, score_to_dict

router = APIRouter(prefix="/api/candidates", tags=["candidates"])


@router.get("/me/profile", response_model=CandidateProfileOut)
def get_my_profile(user: User = Depends(require_candidate), db: Session = Depends(get_db)):
    profile = get_candidate_profile(db, user)
    return candidate_profile_dict(profile, user)


@router.put("/me/profile", response_model=CandidateProfileOut)
def update_my_profile(
    payload: CandidateProfileUpdate, user: User = Depends(require_candidate), db: Session = Depends(get_db)
):
    profile = get_candidate_profile(db, user)
    updates = payload.model_dump(exclude_unset=True)
    if "full_name" in updates and not (updates["full_name"] or "").strip():
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Full name cannot be empty.")
    for field, value in updates.items():
        if field in {"technical_skills", "soft_skills"} and value is None:
            continue
        if field in {"github_url", "linkedin_url", "portfolio_url"} and value is None:
            value = ""
        if isinstance(value, str):
            value = value.strip()
        setattr(profile, field, value)
    db.flush()
    run_ai_analysis(db, profile, commit=False)
    compute_score(db, profile, record_history=True, commit=False)
    create_notification(
        db,
        user.id,
        "Profile updated",
        "Your profile changes were saved. Skills, recommendations and your Proof-of-Work score were refreshed.",
        "success",
        "/candidate/profile",
    )
    log_audit(db, user, "candidate.profile_updated", "candidate_profile", profile.id, {"fields": sorted(updates.keys())})
    db.commit()
    db.refresh(profile)
    return candidate_profile_dict(profile, user)


@router.post("/me/resume", response_model=CandidateProfileOut)
async def upload_resume(
    file: UploadFile = File(...), user: User = Depends(require_candidate), db: Session = Depends(get_db)
):
    profile = get_candidate_profile(db, user)
    original = safe_filename(file.filename or "resume")
    content = await file.read()
    try:
        ext = validate_upload(original, content, RESUME_EXTENSIONS, "resume")
    except UploadError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from None
    relative = save_file(content, "resumes", ext)
    old_path = profile.resume_path
    profile.resume_path = relative
    profile.resume_filename = original
    profile.resume_text = extract_resume_text(content, ext)
    if old_path:
        delete_stored_file(old_path)
    db.flush()
    run_ai_analysis(db, profile, commit=False)
    compute_score(db, profile, record_history=True, commit=False)
    create_notification(
        db,
        user.id,
        "Resume uploaded",
        "Your resume was saved. Available resume text was included in skill analysis.",
        "success",
        "/candidate/profile",
    )
    log_audit(db, user, "candidate.resume_uploaded", "candidate_profile", profile.id, {"filename": original})
    db.commit()
    db.refresh(profile)
    return candidate_profile_dict(profile, user)


@router.get("/me/resume")
def download_resume(user: User = Depends(require_candidate), db: Session = Depends(get_db)):
    profile = get_candidate_profile(db, user)
    if not profile.resume_path:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="No resume uploaded.")
    target = (settings.upload_path / profile.resume_path).resolve()
    base = settings.upload_path.resolve()
    if base not in target.parents or not target.exists():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Resume file is missing from storage.")
    return FileResponse(path=str(target), filename=profile.resume_filename or Path(target).name)


@router.delete("/me/resume", response_model=CandidateProfileOut)
def delete_resume(user: User = Depends(require_candidate), db: Session = Depends(get_db)):
    profile = get_candidate_profile(db, user)
    if profile.resume_path:
        delete_stored_file(profile.resume_path)
    profile.resume_path = ""
    profile.resume_filename = ""
    profile.resume_text = ""
    db.flush()
    compute_score(db, profile, record_history=True, commit=False)
    create_notification(db, user.id, "Resume removed", "Your resume and extracted resume text were removed.", "info", "/candidate/profile")
    log_audit(db, user, "candidate.resume_removed", "candidate_profile", profile.id)
    db.commit()
    db.refresh(profile)
    return candidate_profile_dict(profile, user)


@router.get("/me/overview")
def candidate_overview(user: User = Depends(require_candidate), db: Session = Depends(get_db)):
    profile = get_candidate_profile(db, user)
    analysis = run_ai_analysis(db, profile, commit=True)
    score_row = db.query(Score).filter(Score.candidate_id == profile.id).first()
    if score_row is None:
        score_row = compute_score(db, profile, record_history=True, commit=True)
    evidence_rows = (
        db.query(Evidence).filter(Evidence.candidate_id == profile.id).order_by(Evidence.created_at.desc()).all()
    )
    repo_count = db.query(GitHubRepository).filter(GitHubRepository.candidate_id == profile.id).count()
    notifications = (
        db.query(Notification).filter(Notification.user_id == user.id).order_by(Notification.created_at.desc()).limit(6).all()
    )

    activity: list[dict] = []
    for item in notifications:
        activity.append(
            {
                "type": item.type,
                "title": item.title,
                "detail": item.message,
                "time": item.created_at.isoformat(),
                "link": item.link,
            }
        )
    for evidence in evidence_rows[:3]:
        activity.append(
            {
                "type": "evidence",
                "title": f"Evidence: {evidence.title}",
                "detail": f"{evidence.category} - {evidence.verification_status.replace('_', ' ').title()}",
                "time": evidence.created_at.isoformat(),
                "link": "/candidate/evidence",
            }
        )
    activity.sort(key=lambda entry: entry["time"], reverse=True)

    score = score_to_dict(score_row)
    actions: list[str] = list(analysis["recommendations"][:4])
    if profile_completion(profile) < 100:
        actions.insert(0, "Complete the remaining profile fields to reach 100% profile completion.")

    return {
        "evidence_total": len(evidence_rows),
        "verified_evidence": sum(1 for e in evidence_rows if e.verification_status == "ADMIN_VERIFIED"),
        "ai_inferred_evidence": sum(1 for e in evidence_rows if e.verification_status == "AI_INFERRED"),
        "self_reported_evidence": sum(1 for e in evidence_rows if e.verification_status == "SELF_REPORTED"),
        "extracted_skills": analysis["total_skills"],
        "verified_skills": sum(1 for s in analysis["extracted_skills"] if s["source"] == "ADMIN_VERIFIED"),
        "proof_score": score["overall"],
        "score_components": {
            "evidence_coverage": score["evidence_coverage"],
            "skill_relevance": score["skill_relevance"],
            "verification_quality": score["verification_quality"],
            "project_depth": score["project_depth"],
        },
        "profile_completion": profile_completion(profile),
        "github_repositories": repo_count,
        "unread_notifications": db.query(Notification).filter(Notification.user_id == user.id, Notification.is_read.is_(False)).count(),
        "recent_activity": activity[:8],
        "next_actions": actions[:5],
        "passport_generated": profile.passport is not None,
        "public_sharing": profile.public_sharing,
        "disclaimer": score["disclaimer"],
    }
