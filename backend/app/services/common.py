from __future__ import annotations

from datetime import UTC, datetime
from typing import Any

from sqlalchemy.orm import Session

from app.models import AuditLog, CandidateProfile, Evidence, Job, Notification, RecruiterProfile, User
from app.services.skills_engine import canonicalize_skill

SOURCE_PRIORITY = {"AI_INFERRED": 0, "SELF_REPORTED": 1, "ADMIN_VERIFIED": 2}


def utcnow() -> datetime:
    return datetime.now(UTC)


def create_notification(
    db: Session,
    user_id: int,
    title: str,
    message: str,
    type_: str = "info",
    link: str = "",
    commit: bool = False,
) -> Notification:
    notification = Notification(user_id=user_id, title=title[:200], message=message, type=type_, link=link)
    db.add(notification)
    if commit:
        db.commit()
        db.refresh(notification)
    return notification


def notify_admins(
    db: Session, title: str, message: str, type_: str = "info", link: str = "", commit: bool = False
) -> None:
    admins = db.query(User).filter(User.role == "admin", User.is_active.is_(True)).all()
    for admin in admins:
        db.add(Notification(user_id=admin.id, title=title[:200], message=message, type=type_, link=link))
    if commit:
        db.commit()


def log_audit(
    db: Session,
    actor: User | None,
    action: str,
    target_type: str = "",
    target_id: int | None = None,
    details: dict[str, Any] | None = None,
    commit: bool = False,
) -> AuditLog:
    entry = AuditLog(
        actor_id=actor.id if actor else None,
        actor_role=actor.role if actor else "system",
        action=action,
        target_type=target_type,
        target_id=target_id,
        details=details or {},
    )
    db.add(entry)
    if commit:
        db.commit()
        db.refresh(entry)
    return entry


def profile_completion(profile: CandidateProfile) -> int:
    checks = [
        bool(profile.full_name.strip()),
        bool(profile.headline.strip()),
        bool(profile.phone.strip()),
        bool(profile.location.strip()),
        bool(profile.career_objective.strip()),
        bool(profile.education.strip()),
        bool(profile.degree.strip()),
        bool(profile.department.strip()),
        profile.graduation_year is not None,
        len(profile.technical_skills or []) > 0,
        len(profile.soft_skills or []) > 0,
        any([profile.github_url.strip(), profile.linkedin_url.strip(), profile.portfolio_url.strip()]),
        bool(profile.resume_path),
    ]
    return round(sum(1 for check in checks if check) / len(checks) * 100)


def candidate_profile_dict(profile: CandidateProfile, user: User) -> dict[str, Any]:
    return {
        "id": profile.id,
        "user_id": profile.user_id,
        "email": user.email,
        "public_id": profile.public_id,
        "full_name": profile.full_name,
        "headline": profile.headline,
        "phone": profile.phone,
        "location": profile.location,
        "career_objective": profile.career_objective,
        "education": profile.education,
        "degree": profile.degree,
        "department": profile.department,
        "graduation_year": profile.graduation_year,
        "technical_skills": profile.technical_skills or [],
        "soft_skills": profile.soft_skills or [],
        "github_url": profile.github_url,
        "linkedin_url": profile.linkedin_url,
        "portfolio_url": profile.portfolio_url,
        "resume_filename": profile.resume_filename,
        "has_resume": bool(profile.resume_path),
        "resume_text_available": bool(profile.resume_text.strip()),
        "public_sharing": profile.public_sharing,
        "share_token": profile.share_token if profile.public_sharing else None,
        "completion": profile_completion(profile),
        "created_at": profile.created_at,
        "updated_at": profile.updated_at,
    }


def user_to_dict(user: User) -> dict[str, Any]:
    full_name = ""
    company = ""
    designation = ""
    phone = ""
    candidate_profile_id = None
    public_id = None
    if user.role == "candidate" and user.candidate_profile:
        full_name = user.candidate_profile.full_name
        phone = user.candidate_profile.phone
        candidate_profile_id = user.candidate_profile.id
        public_id = user.candidate_profile.public_id
    elif user.role == "recruiter" and user.recruiter_profile:
        full_name = user.recruiter_profile.full_name
        company = user.recruiter_profile.company
        designation = user.recruiter_profile.designation
        phone = user.recruiter_profile.phone
    return {
        "id": user.id,
        "email": user.email,
        "role": user.role,
        "is_active": user.is_active,
        "full_name": full_name,
        "company": company,
        "designation": designation,
        "phone": phone,
        "candidate_profile_id": candidate_profile_id,
        "public_id": public_id,
        "created_at": user.created_at,
    }


def evidence_to_dict(evidence: Evidence) -> dict[str, Any]:
    return {
        "id": evidence.id,
        "candidate_id": evidence.candidate_id,
        "title": evidence.title,
        "category": evidence.category,
        "description": evidence.description,
        "skills": evidence.skills or [],
        "date": evidence.date,
        "external_url": evidence.external_url,
        "source": evidence.source,
        "github_repo_id": evidence.github_repo_id,
        "verification_status": evidence.verification_status,
        "flagged": evidence.flagged,
        "flag_reason": evidence.flag_reason,
        "created_at": evidence.created_at,
        "updated_at": evidence.updated_at,
        "documents": [
            {
                "id": document.id,
                "filename": document.filename,
                "content_type": document.content_type,
                "size": document.size,
                "uploaded_at": document.uploaded_at,
            }
            for document in evidence.documents
        ],
    }


def job_to_dict(job: Job, shortlisted_count: int = 0) -> dict[str, Any]:
    return {
        "id": job.id,
        "recruiter_id": job.recruiter_id,
        "title": job.title,
        "company": job.company,
        "description": job.description,
        "location": job.location,
        "job_type": job.job_type,
        "experience_min": job.experience_min,
        "experience_max": job.experience_max,
        "required_skills": job.required_skills or [],
        "created_at": job.created_at,
        "updated_at": job.updated_at,
        "applications_shortlisted": shortlisted_count,
    }


def get_candidate_profile(db: Session, user: User) -> CandidateProfile:
    from fastapi import HTTPException, status

    profile = db.query(CandidateProfile).filter(CandidateProfile.user_id == user.id).first()
    if profile is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Candidate profile not found")
    return profile


def get_recruiter_profile(db: Session, user: User) -> RecruiterProfile:
    from fastapi import HTTPException, status

    profile = db.query(RecruiterProfile).filter(RecruiterProfile.user_id == user.id).first()
    if profile is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Recruiter profile not found")
    return profile


def canonical_skill_list(raw: list[str] | None) -> list[str]:
    seen: set[str] = set()
    result: list[str] = []
    for item in raw or []:
        name, _ = canonicalize_skill(item)
        if name and name.lower() not in seen:
            seen.add(name.lower())
            result.append(name)
    return result
