from __future__ import annotations

from typing import Any

from sqlalchemy.orm import Session

from app.models import (
    CandidateProfile,
    CandidateSkill,
    Evidence,
    GitHubRepository,
    Score,
    ScoreHistory,
    ScoringConfig,
    User,
)
from app.services.ai_service import run_ai_analysis
from app.services.common import utcnow

DISCLAIMER = (
    "The Proof-of-Work score summarises submitted evidence only. It is not a definitive "
    "measure of ability and must not be used as an automated hiring decision."
)

STATUS_FACTORS = {"SELF_REPORTED": 0.20, "AI_INFERRED": 0.45, "ADMIN_VERIFIED": 1.0}
STATUS_LABELS = {
    "SELF_REPORTED": "Self-reported",
    "AI_INFERRED": "AI-inferred from evidence",
    "ADMIN_VERIFIED": "Admin-verified",
}


def get_or_create_config(db: Session) -> ScoringConfig:
    config = db.query(ScoringConfig).first()
    if config is None:
        config = ScoringConfig()
        db.add(config)
        db.flush()
    return config


def _weights(config: ScoringConfig) -> dict[str, float]:
    return {
        "evidence_coverage": float(config.evidence_coverage_weight),
        "skill_relevance": float(config.skill_relevance_weight),
        "verification_quality": float(config.verification_quality_weight),
        "project_depth": float(config.project_depth_weight),
    }


def compute_score(
    db: Session, candidate: CandidateProfile, record_history: bool = True, commit: bool = True
) -> Score:
    run_ai_analysis(db, candidate, commit=False)
    config = get_or_create_config(db)
    weights = _weights(config)
    evidence_list = (
        db.query(Evidence).filter(Evidence.candidate_id == candidate.id).order_by(Evidence.created_at.desc()).all()
    )
    repos = db.query(GitHubRepository).filter(GitHubRepository.candidate_id == candidate.id).all()
    skills = db.query(CandidateSkill).filter(CandidateSkill.candidate_id == candidate.id).all()
    evidence_by_id = {item.id: item for item in evidence_list}

    evidence_count = len(evidence_list)
    category_count = len({item.category for item in evidence_list})

    # 1. Evidence coverage: 70% quantity (5 records = full) + 30% category variety (4 categories = full).
    count_factor = min(evidence_count, 5) / 5
    diversity_factor = min(category_count, 4) / 4
    coverage_ratio = 0.7 * count_factor + 0.3 * diversity_factor if evidence_count else 0.0
    coverage_score = round(weights["evidence_coverage"] * coverage_ratio, 2)

    # 2. Skill relevance: share of recorded skills that are demonstrated in evidence or repos,
    #    plus breadth of demonstrated skills (6 skills = full breadth).
    total_skills = len(skills)
    demonstrated = [skill for skill in skills if skill.evidence_ids or skill.repo_ids]
    demonstrated_count = len(demonstrated)
    if total_skills:
        demonstrated_ratio = demonstrated_count / total_skills
        breadth_factor = min(demonstrated_count, 6) / 6
        relevance_ratio = 0.65 * demonstrated_ratio + 0.35 * breadth_factor
    else:
        demonstrated_ratio = 0.0
        relevance_ratio = 0.0
    relevance_score = round(weights["skill_relevance"] * relevance_ratio, 2)

    # 3. Verification quality: average verification factor across evidence records.
    if evidence_count:
        factor_sum = sum(STATUS_FACTORS.get(item.verification_status, 0.0) for item in evidence_list)
        verification_ratio = factor_sum / evidence_count
    else:
        verification_ratio = 0.0
    verification_score = round(weights["verification_quality"] * verification_ratio, 2)

    # 4. Project depth: richness signals from descriptions, links, documents and repositories.
    depth_cap = 20.0
    depth_points = 0.0
    depth_details: list[str] = []
    for evidence in evidence_list:
        points = 2.0  # a recorded item exists
        desc_len = len((evidence.description or "").strip())
        if desc_len >= 120:
            points += 2.0
        elif desc_len >= 40:
            points += 1.0
        if evidence.external_url:
            points += 1.0
        if evidence.documents:
            points += 1.0
        depth_points += points
        depth_details.append(f"{evidence.title}: {points:g} depth points")
    evidence_repo_ids = {item.github_repo_id for item in evidence_list if item.github_repo_id}
    for repo in repos:
        if repo.id in evidence_repo_ids:
            continue
        points = 2.0
        if repo.languages:
            points += 1.0
        if len(repo.readme_excerpt or "") >= 80:
            points += 1.0
        if repo.structure:
            points += 1.0
        depth_points += points
        depth_details.append(f"GitHub repository {repo.repo_name}: {points:g} depth points")
    depth_ratio = min(depth_points, depth_cap) / depth_cap
    depth_score = round(weights["project_depth"] * depth_ratio, 2)

    overall = round(coverage_score + relevance_score + verification_score + depth_score, 1)
    # Keep the total inside 0..100 even if an administrator sets unusual weights.
    overall = max(0.0, min(100.0, overall))

    breakdown = {
        "evidence_coverage": {
            "label": "Evidence Coverage",
            "score": coverage_score,
            "max_score": weights["evidence_coverage"],
            "ratio": round(coverage_ratio, 3),
            "explanation": (
                f"{evidence_count} evidence record(s) across {category_count} category(ies). "
                "Quantity counts up to 5 records (70%) and category variety up to 4 categories (30%)."
            ),
            "details": {"evidence_count": evidence_count, "category_count": category_count},
        },
        "skill_relevance": {
            "label": "Skill Relevance",
            "score": relevance_score,
            "max_score": weights["skill_relevance"],
            "ratio": round(relevance_ratio, 3),
            "explanation": (
                f"{demonstrated_count} of {total_skills} recorded skill(s) are linked to evidence or repositories. "
                "The component blends that share (65%) with breadth of demonstrated skills (35%, full at 6 skills)."
            ),
            "details": {
                "total_skills": total_skills,
                "demonstrated_skills": demonstrated_count,
                "profile_only_skills": total_skills - demonstrated_count,
            },
        },
        "verification_quality": {
            "label": "Verification Quality",
            "score": verification_score,
            "max_score": weights["verification_quality"],
            "ratio": round(verification_ratio, 3),
            "explanation": (
                "Average review strength across evidence: self-reported = 0.20, AI-inferred = 0.45, "
                "admin-verified = 1.00. No evidence gives zero."
            ),
            "details": {
                "self_reported": sum(1 for e in evidence_list if e.verification_status == "SELF_REPORTED"),
                "ai_inferred": sum(1 for e in evidence_list if e.verification_status == "AI_INFERRED"),
                "admin_verified": sum(1 for e in evidence_list if e.verification_status == "ADMIN_VERIFIED"),
            },
        },
        "project_depth": {
            "label": "Demonstrated Project Depth",
            "score": depth_score,
            "max_score": weights["project_depth"],
            "ratio": round(depth_ratio, 3),
            "explanation": (
                "Richness signals: each evidence record (2), detailed description (up to +2), external link (+1), "
                "supporting document (+1), and repository signals. Full depth at 20 points."
            ),
            "details": {"depth_points": round(depth_points, 2), "depth_cap": depth_cap, "signals": depth_details},
        },
    }

    reasons: list[str] = []
    if evidence_count == 0:
        reasons.append("No evidence submitted yet. Coverage, verification quality and depth score zero.")
    else:
        reasons.append(
            f"{evidence_count} evidence record(s) across {category_count} category(ies) produce "
            f"{coverage_score:g} of {weights['evidence_coverage']:g} coverage points."
        )
        verified = sum(1 for e in evidence_list if e.verification_status == "ADMIN_VERIFIED")
        if verified:
            reasons.append(f"{verified} evidence record(s) are admin-verified, strengthening verification quality.")
        else:
            reasons.append("No evidence is admin-verified yet. Admin review can raise verification quality.")
    if total_skills == 0:
        reasons.append("No skills were extracted. Add profile skills and evidence descriptions with concrete skill names.")
    else:
        reasons.append(
            f"{demonstrated_count} of {total_skills} recorded skill(s) are backed by evidence or repositories, "
            f"producing {relevance_score:g} of {weights['skill_relevance']:g} relevance points."
        )
        if total_skills > demonstrated_count:
            reasons.append(
                f"{total_skills - demonstrated_count} skill(s) are listed only on the profile without supporting evidence."
            )
    reasons.append(
        f"Depth signals total {depth_points:g} of {depth_cap:g} points, producing "
        f"{depth_score:g} of {weights['project_depth']:g} depth points."
    )
    reasons.append(DISCLAIMER)

    contributing: list[dict[str, Any]] = []
    for evidence in evidence_list:
        supporting = []
        if evidence.external_url:
            supporting.append("external link")
        if evidence.documents:
            supporting.append(f"{len(evidence.documents)} document(s)")
        linked_skills = sorted(
            {
                skill.name
                for skill in skills
                if evidence.id in (skill.evidence_ids or [])
            }
        )
        contributing.append(
            {
                "id": evidence.id,
                "title": evidence.title,
                "category": evidence.category,
                "verification_status": evidence.verification_status,
                "supporting": supporting,
                "linked_skills": linked_skills,
                "contribution": (
                    f"{STATUS_LABELS.get(evidence.verification_status, evidence.verification_status)}; "
                    + (", ".join(supporting) if supporting else "no attached link or document")
                ),
            }
        )
    for repo in repos:
        contributing.append(
            {
                "id": None,
                "repo_id": repo.id,
                "title": f"GitHub repository analysis: {repo.repo_name}",
                "category": "GitHub Repositories",
                "verification_status": "AI_INFERRED",
                "supporting": [f"{repo.stars} star(s)", f"{len(repo.languages or {})} language(s)"],
                "linked_skills": repo.inferred_skills or [],
                "contribution": "AI-inferred from public repository metadata, README and languages.",
            }
        )

    score = db.query(Score).filter(Score.candidate_id == candidate.id).first()
    now = utcnow()
    if score is None:
        score = Score(candidate_id=candidate.id)
        db.add(score)
    score.overall = overall
    score.evidence_coverage = coverage_score
    score.skill_relevance = relevance_score
    score.verification_quality = verification_score
    score.project_depth = depth_score
    score.breakdown = breakdown
    score.reasons = reasons
    score.contributing_evidence = contributing
    score.weights = weights
    score.computed_at = now
    db.flush()
    if record_history:
        db.add(
            ScoreHistory(
                candidate_id=candidate.id,
                overall=overall,
                evidence_coverage=coverage_score,
                skill_relevance=relevance_score,
                verification_quality=verification_score,
                project_depth=depth_score,
                evidence_count=evidence_count,
                computed_at=now,
            )
        )
    if commit:
        db.commit()
        db.refresh(score)
    return score


def score_to_dict(score: Score) -> dict[str, Any]:
    return {
        "candidate_id": score.candidate_id,
        "overall": score.overall,
        "evidence_coverage": score.evidence_coverage,
        "skill_relevance": score.skill_relevance,
        "verification_quality": score.verification_quality,
        "project_depth": score.project_depth,
        "breakdown": score.breakdown,
        "reasons": score.reasons,
        "contributing_evidence": score.contributing_evidence,
        "weights": score.weights,
        "computed_at": score.computed_at,
        "disclaimer": DISCLAIMER,
    }


def compute_all_scores(db: Session, admin: User | None = None) -> int:
    candidates = db.query(CandidateProfile).all()
    for candidate in candidates:
        compute_score(db, candidate, record_history=True, commit=False)
    db.commit()
    return len(candidates)
