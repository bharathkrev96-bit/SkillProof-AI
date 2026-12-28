"""Skill gap matching against real job requirements and persisted candidate skills."""

from __future__ import annotations

from typing import Any

from sqlalchemy.orm import Session

from app.models import CandidateProfile, CandidateSkill, Job
from app.services.ai_service import run_ai_analysis
from app.services.skills_engine import TAXONOMY, canonicalize_skill

LEARNING_AREAS = {
    "Programming Languages": "Practice core language features, data structures and clean code in small exercises.",
    "Web Development": "Build a complete web feature from interface to API, then document the architecture.",
    "Data & AI": "Complete a data project with cleaning, modelling, evaluation and a clear results notebook.",
    "Databases": "Design a normalised schema, write joins and indexes, and explain query performance.",
    "Cloud & DevOps": "Containerise an app, add a CI workflow and document how it is deployed locally.",
    "Mobile Development": "Ship a small mobile app with navigation, API data and offline handling.",
    "Design": "Create a short case study that shows the problem, wireframes, visual design and usability findings.",
    "Quality Assurance": "Add automated tests to an existing project and report coverage and defects found.",
    "Project & Collaboration": "Use a visible task board and sprint notes for your next team project.",
    "Professional Skills": "Describe this skill with a concrete example of your actions and the result.",
    "Other": "Build a small project that uses this skill and publish the evidence with a clear README.",
}


def _project_idea(skill: str, category: str) -> str:
    ideas = {
        "Python": "Build a Python data tool that reads a public dataset, validates inputs, exports a report and includes pytest tests.",
        "SQL": "Design a relational schema for a small booking system, load sample data and publish five analysis queries with results.",
        "React": "Build a responsive React dashboard that fetches a public API, handles loading and errors, and includes reusable components.",
        "FastAPI": "Create a FastAPI service with validated endpoints, JWT authentication and documented tests.",
        "Machine Learning": "Train and evaluate a model on a public dataset, report metrics honestly and explain limitations.",
        "Docker": "Containerise an existing project with a Dockerfile and document the exact local run commands.",
        "Figma": "Redesign a local service website in Figma and publish the problem statement, wireframes and final prototype.",
    }
    if skill in ideas:
        return ideas[skill]
    return (
        f"Build a small end-to-end project that applies {skill}, publish the code or artefact, "
        "and write a README with the problem, your actions and the measurable result."
    )


def job_required_skills(job: Job) -> list[str]:
    raw = [skill.skill_name for skill in job.skills] if job.skills else (job.required_skills or [])
    result: list[str] = []
    seen: set[str] = set()
    for name in raw:
        canonical, _ = canonicalize_skill(name)
        key = canonical.lower()
        if canonical and key not in seen:
            seen.add(key)
            result.append(canonical)
    return result


def build_skill_gap(db: Session, candidate: CandidateProfile, job: Job) -> dict[str, Any]:
    run_ai_analysis(db, candidate, commit=False)
    db.flush()
    skill_rows = {(row.normalized_name): row for row in db.query(CandidateSkill).filter(CandidateSkill.candidate_id == candidate.id).all()}
    required = job_required_skills(job)
    matched: list[dict[str, Any]] = []
    partial: list[dict[str, Any]] = []
    missing: list[dict[str, Any]] = []

    for name in required:
        canonical, category = canonicalize_skill(name)
        row = skill_rows.get(canonical.lower())
        if row is None and canonical.lower() != name.lower():
            row = skill_rows.get(name.lower())
        if row is None:
            missing.append({"name": canonical, "category": category})
            continue
        item = {
            "name": canonical,
            "candidate_skill_name": row.name,
            "category": row.category,
            "source": row.source,
            "confidence": row.confidence,
            "evidence_ids": row.evidence_ids or [],
            "repo_ids": row.repo_ids or [],
        }
        # A skill is "partially demonstrated" when it is only self-reported on the profile
        # and no evidence record or repository link is linked to it.
        has_evidence = bool(row.evidence_ids or row.repo_ids)
        if row.source == "SELF_REPORTED" and not has_evidence:
            partial.append(item | {"reason": "Listed on the profile only; no linked evidence yet."})
        else:
            matched.append(item)

    total = len(required)
    readiness_score = round((len(matched) + 0.5 * len(partial)) / total * 100) if total else 0
    if total == 0:
        indicator = "NOT_READY"
        readiness_label = "Add required skills to this job"
    elif readiness_score >= 75:
        indicator = "READY"
        readiness_label = "Evidence aligns strongly with the role"
    elif readiness_score >= 40:
        indicator = "DEVELOPING"
        readiness_label = "Some evidence aligns; close the gaps below"
    else:
        indicator = "NOT_READY"
        readiness_label = "More evidence is needed for this role"

    recommended_projects = [
        {
            "skill": item["name"],
            "category": item["category"],
            "idea": _project_idea(item["name"], item["category"]),
        }
        for item in [*missing, *partial]
    ]
    areas: list[str] = []
    for item in [*missing, *partial]:
        category = item["category"]
        area = {
            "category": category,
            "skills": [],
            "guidance": LEARNING_AREAS.get(category, LEARNING_AREAS["Other"]),
        }
        existing = next((entry for entry in areas if entry["category"] == category), None)
        if existing:
            existing["skills"].append(item["name"])
        else:
            area["skills"].append(item["name"])
            areas.append(area)

    return {
        "job": {
            "id": job.id,
            "title": job.title,
            "company": job.company,
            "location": job.location,
            "job_type": job.job_type,
            "experience_min": job.experience_min,
            "experience_max": job.experience_max,
            "required_skills": required,
        },
        "matched_skills": matched,
        "partial_skills": partial,
        "missing_skills": missing,
        "matched_count": len(matched),
        "partial_count": len(partial),
        "missing_count": len(missing),
        "required_count": total,
        "readiness_score": readiness_score,
        "readiness_indicator": indicator,
        "readiness_label": readiness_label,
        "recommended_projects": recommended_projects,
        "learning_areas": areas,
        "generated_at": None,
    }


def gap_to_dict(gap: dict[str, Any]) -> dict[str, Any]:
    from datetime import UTC, datetime

    return gap | {"generated_at": datetime.now(UTC)}
