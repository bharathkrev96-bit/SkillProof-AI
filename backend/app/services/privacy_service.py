"""Blind-hiring privacy helpers. Identity fields are removed in this module, at the API layer."""

from __future__ import annotations

import hashlib
from typing import Any

from sqlalchemy.orm import Session

from app.core.config import settings
from app.models import CandidateProfile, CandidateSkill, Evidence, GitHubRepository, RevealRequest, Score, User
from app.services.scoring_service import compute_score, score_to_dict

BLIND_NOTE = (
    "Blind view: candidate name, college, contact details, links, documents and repository owner are hidden. "
    "Identity is disclosed only after an administrator approves a reveal request."
)


def anonymous_id(candidate: CandidateProfile) -> str:
    digest = hashlib.sha256(f"{candidate.public_id}:{settings.jwt_secret}".encode()).hexdigest()[:6].upper()
    return f"CAND-{digest}"


def get_approved_reveal(db: Session, recruiter_user_id: int, candidate_id: int) -> RevealRequest | None:
    return (
        db.query(RevealRequest)
        .filter(
            RevealRequest.recruiter_id == recruiter_user_id,
            RevealRequest.candidate_id == candidate_id,
            RevealRequest.status == "APPROVED",
        )
        .order_by(RevealRequest.reviewed_at.desc())
        .first()
    )


def _identity(candidate: CandidateProfile, user: User) -> dict[str, Any]:
    return {
        "full_name": candidate.full_name,
        "email": user.email,
        "phone": candidate.phone,
        "location": candidate.location,
        "headline": candidate.headline,
        "education": candidate.education,
        "degree": candidate.degree,
        "department": candidate.department,
        "graduation_year": candidate.graduation_year,
        "github_url": candidate.github_url,
        "linkedin_url": candidate.linkedin_url,
        "portfolio_url": candidate.portfolio_url,
    }


def blind_candidate_payload(db: Session, recruiter_user_id: int, candidate: CandidateProfile) -> dict[str, Any]:
    """Build the recruiter-facing candidate record. Never include identity before approval."""
    user = candidate.user
    score = db.query(Score).filter(Score.candidate_id == candidate.id).first()
    if score is None:
        score = compute_score(db, candidate, record_history=True, commit=True)
    reveal = get_approved_reveal(db, recruiter_user_id, candidate.id)
    revealed = reveal is not None

    evidence_rows = (
        db.query(Evidence).filter(Evidence.candidate_id == candidate.id).order_by(Evidence.created_at.desc()).all()
    )
    repos = (
        db.query(GitHubRepository)
        .filter(GitHubRepository.candidate_id == candidate.id)
        .order_by(GitHubRepository.analyzed_at.desc())
        .all()
    )

    evidence_payload: list[dict[str, Any]] = []
    for item in evidence_rows:
        entry: dict[str, Any] = {
            "id": item.id,
            "title": item.title,
            "category": item.category,
            "description": item.description,
            "skills": item.skills or [],
            "date": item.date.isoformat() if item.date else None,
            "verification_status": item.verification_status,
            "source": item.source,
            "flagged": item.flagged,
            "has_document": bool(item.documents),
            "document_count": len(item.documents),
            "has_external_link": bool(item.external_url),
        }
        if revealed:
            entry["external_url"] = item.external_url
            entry["documents"] = [
                {
                    "id": document.id,
                    "filename": document.filename,
                    "content_type": document.content_type,
                    "size": document.size,
                }
                for document in item.documents
            ]
        evidence_payload.append(entry)

    repo_payload: list[dict[str, Any]] = []
    for repo in repos:
        entry = {
            "id": repo.id,
            "description": repo.description,
            "languages": repo.languages or {},
            "stars": repo.stars,
            "forks": repo.forks,
            "technologies": repo.technologies or [],
            "inferred_skills": repo.inferred_skills or [],
            "readme_available": bool((repo.readme_excerpt or "").strip()),
            "structure_count": len(repo.structure or []),
            "analyzed_at": repo.analyzed_at.isoformat() if repo.analyzed_at else None,
            "analysis_note": repo.analysis_note,
        }
        if revealed:
            entry.update({"repo_name": repo.repo_name, "owner": repo.owner, "html_url": repo.html_url})
        else:
            entry.update({"repo_name": f"Masked repository #{repo.id}", "owner": "", "html_url": ""})
        repo_payload.append(entry)

    # Candidate skills are derived from profile and evidence; they are safe to expose in blind view.
    skill_rows = db.query(CandidateSkill).filter(CandidateSkill.candidate_id == candidate.id).all()
    skills_payload = [
        {
            "name": skill.name,
            "category": skill.category,
            "source": skill.source,
            "sources": skill.sources,
            "confidence": skill.confidence,
            "evidence_ids": skill.evidence_ids,
            "repo_ids": skill.repo_ids,
        }
        for skill in sorted(skill_rows, key=lambda row: (-row.confidence, row.name))
    ]

    passport = candidate.passport
    if revealed:
        passport_payload: dict[str, Any] = {
            "available": passport is not None,
            "public_sharing": candidate.public_sharing,
            "public_url": (
                f"{settings.frontend_url.rstrip('/')}/passport/{candidate.share_token}"
                if candidate.public_sharing and candidate.share_token
                else None
            ),
        }
    else:
        # Never disclose the share token before identity approval: the public passport contains the candidate's name.
        passport_payload = {
            "available": passport is not None,
            "public_sharing": candidate.public_sharing,
            "public_url": None,
            "note": "Passport content is available in this blind view. The public link is withheld until identity is revealed.",
        }

    payload: dict[str, Any] = {
        "id": candidate.id,
        "anonymous_id": anonymous_id(candidate),
        "identity_revealed": revealed,
        "reveal_approved_at": reveal.reviewed_at.isoformat() if reveal and reveal.reviewed_at else None,
        "display_name": candidate.full_name if revealed else anonymous_id(candidate),
        "headline": candidate.headline if revealed else "Blind candidate profile",
        "identity": _identity(candidate, user) if revealed else None,
        "blind_note": BLIND_NOTE,
        "skills": skills_payload,
        "technical_skills": (candidate.technical_skills or []) if revealed else [],
        "soft_skills": (candidate.soft_skills or []) if revealed else [],
        "education_summary": (
            {
                "education": candidate.education,
                "degree": candidate.degree,
                "department": candidate.department,
                "graduation_year": candidate.graduation_year,
            }
            if revealed
            else None
        ),
        "evidence": evidence_payload,
        "evidence_count": len(evidence_payload),
        "verified_evidence_count": sum(1 for e in evidence_rows if e.verification_status == "ADMIN_VERIFIED"),
        "repositories": repo_payload,
        "score": score_to_dict(score),
        "passport": passport_payload,
        "profile_completion": None,
    }
    if revealed:
        from app.services.common import profile_completion

        payload["profile_completion"] = profile_completion(candidate)
    return payload
