"""AI-assisted skill analysis with a deterministic local fallback.

The rule engine only records skills that are explicitly present in candidate data.
Optional Ollama support rephrases project summaries only; it never adds skills.
"""

from __future__ import annotations

import json
import re
from datetime import UTC, datetime
from typing import Any

import httpx
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models import CandidateProfile, CandidateSkill, Evidence, GitHubRepository, Skill
from app.services.common import SOURCE_PRIORITY
from app.services.skills_engine import canonicalize_skill, extract_skills

CATEGORY_ORDER = [
    "Programming Languages",
    "Web Development",
    "Data & AI",
    "Databases",
    "Cloud & DevOps",
    "Mobile Development",
    "Design",
    "Quality Assurance",
    "Project & Collaboration",
    "Professional Skills",
    "Other",
]


def _shorten(text: str, limit: int = 230) -> str:
    clean = " ".join((text or "").split())
    if len(clean) <= limit:
        return clean
    cut = clean[:limit].rsplit(" ", 1)[0]
    return cut.rstrip(".,;:") + "..."


def _first_sentences(text: str, limit: int = 230) -> str:
    clean = " ".join((text or "").split())
    if not clean:
        return ""
    sentences = re.split(r"(?<=[.!?])\s+", clean)
    result = ""
    for sentence in sentences:
        candidate = (result + " " + sentence).strip()
        if len(candidate) > limit and result:
            break
        result = candidate
    return _shorten(result, limit)


def _maybe_ollama_summaries(summaries: list[dict[str, Any]]) -> tuple[list[dict[str, Any]], bool]:
    """Optionally refine summary wording with a local Ollama model. Falls back silently."""
    if not settings.ollama_enabled or not summaries:
        return summaries, False
    refined = False
    for summary in summaries[:3]:
        prompt = (
            "Rewrite this project summary in one factual, neutral sentence. "
            "Use only facts in the text. Do not add skills, metrics, employers or claims. "
            f"Return plain text only.\n\n{summary['summary']}"
        )
        try:
            response = httpx.post(
                f"{settings.ollama_base_url.rstrip('/')}/api/generate",
                json={"model": settings.ollama_model, "prompt": prompt, "stream": False},
                timeout=8.0,
            )
            if response.status_code == 200:
                text = " ".join(str(response.json().get("response", "")).split())
                if 20 <= len(text) <= 400:
                    summary["summary"] = text
                    refined = True
        except Exception:
            break
    return summaries, refined


def _add_skill(
    skills_map: dict[str, dict[str, Any]],
    raw_name: str,
    source: str,
    confidence: float,
    evidence_id: int | None = None,
    repo_id: int | None = None,
) -> None:
    name, category = canonicalize_skill(raw_name)
    if not name:
        return
    key = name.lower()
    entry = skills_map.get(key)
    if entry is None:
        entry = {
            "name": name,
            "category": category,
            "source": source,
            "sources": [],
            "confidence": 0.0,
            "evidence_ids": [],
            "repo_ids": [],
        }
        skills_map[key] = entry
    if category != "Other" and entry["category"] == "Other":
        entry["category"] = category
    if source not in entry["sources"]:
        entry["sources"].append(source)
    if SOURCE_PRIORITY.get(source, 0) > SOURCE_PRIORITY.get(entry["source"], 0):
        entry["source"] = source
    entry["confidence"] = max(entry["confidence"], confidence)
    if evidence_id is not None and evidence_id not in entry["evidence_ids"]:
        entry["evidence_ids"].append(evidence_id)
    if repo_id is not None and repo_id not in entry["repo_ids"]:
        entry["repo_ids"].append(repo_id)


def run_ai_analysis(db: Session, candidate: CandidateProfile, commit: bool = True) -> dict[str, Any]:
    skills_map: dict[str, dict[str, Any]] = {}
    evidence_list = (
        db.query(Evidence).filter(Evidence.candidate_id == candidate.id).order_by(Evidence.created_at.desc()).all()
    )
    repos = (
        db.query(GitHubRepository)
        .filter(GitHubRepository.candidate_id == candidate.id)
        .order_by(GitHubRepository.analyzed_at.desc())
        .all()
    )
    evidence_by_id = {item.id: item for item in evidence_list}
    repo_by_id = {repo.id: repo for repo in repos}

    # 1. Profile: explicitly self-reported.
    for name in candidate.technical_skills or []:
        _add_skill(skills_map, name, "SELF_REPORTED", 35.0)
    for name in candidate.soft_skills or []:
        _add_skill(skills_map, name, "SELF_REPORTED", 30.0)

    # 2. Evidence: explicit skills and skills inferred from the written description.
    verified_evidence_skills: dict[str, list[int]] = {}
    for evidence in evidence_list:
        linked: list[str] = []
        explicit_source = "AI_INFERRED" if evidence.source == "github" else "SELF_REPORTED"
        explicit_confidence = 44.0 if evidence.source == "github" else 48.0
        for name in evidence.skills or []:
            _add_skill(skills_map, name, explicit_source, explicit_confidence, evidence_id=evidence.id)
            linked.append(name)
        extracted = extract_skills(f"{evidence.title}. {evidence.description}")
        for item in extracted:
            _add_skill(skills_map, item["name"], "AI_INFERRED", 40.0, evidence_id=evidence.id)
            linked.append(item["name"])
        # Evidence submitted from GitHub analysis is AI-inferred, not self-reported.
        if evidence.source == "github" and evidence.github_repo_id in repo_by_id:
            repo = repo_by_id[evidence.github_repo_id]
            for name in repo.inferred_skills or []:
                _add_skill(skills_map, name, "AI_INFERRED", 46.0, evidence_id=evidence.id, repo_id=repo.id)
                linked.append(name)
        if evidence.verification_status == "ADMIN_VERIFIED":
            for name in linked:
                canonical, _ = canonicalize_skill(name)
                verified_evidence_skills.setdefault(canonical.lower(), []).append(evidence.id)

    # 3. GitHub repository analyses.
    for repo in repos:
        bonus = 6.0 if repo.stars >= 5 else (3.0 if repo.stars >= 1 else 0.0)
        for name in repo.inferred_skills or repo.technologies or []:
            _add_skill(skills_map, name, "AI_INFERRED", 50.0 + bonus, repo_id=repo.id)

    # 4. Resume text, when available (text extracted on upload).
    resume_chars = len((candidate.resume_text or "").strip())
    if resume_chars:
        for item in extract_skills(candidate.resume_text):
            _add_skill(skills_map, item["name"], "AI_INFERRED", 38.0)

    # Promote skills supported by admin-verified evidence and compute final confidence.
    for key, entry in skills_map.items():
        verified_ids = verified_evidence_skills.get(key, [])
        if verified_ids:
            entry["source"] = "ADMIN_VERIFIED"
            entry["sources"] = sorted(set(entry["sources"]) | {"ADMIN_VERIFIED"})
        link_count = len(entry["evidence_ids"])
        base = 38.0
        if "SELF_REPORTED" in entry["sources"]:
            base += 10.0
        if "AI_INFERRED" in entry["sources"]:
            base += 5.0
        base += min(link_count, 3) * 11.0
        base += min(len(entry["repo_ids"]), 2) * 7.0
        if len(entry["sources"]) > 1:
            base += 8.0
        if "ADMIN_VERIFIED" in entry["sources"]:
            base += 28.0
        if verified_ids:
            base += 5.0
        entry["confidence"] = round(min(base, 97.0), 1)
        if verified_ids:
            for evidence_id in verified_ids:
                if evidence_id not in entry["evidence_ids"]:
                    entry["evidence_ids"].append(evidence_id)

    ordered = sorted(
        skills_map.values(),
        key=lambda item: (-SOURCE_PRIORITY.get(item["source"], 0), -item["confidence"], item["name"]),
    )

    # Persist candidate skills (replace the previous snapshot).
    db.query(CandidateSkill).filter(CandidateSkill.candidate_id == candidate.id).delete(synchronize_session=False)
    db.flush()
    catalog = {skill.name.lower(): skill.id for skill in db.query(Skill).all()}
    for entry in ordered:
        db.add(
            CandidateSkill(
                candidate_id=candidate.id,
                skill_id=catalog.get(entry["name"].lower()),
                name=entry["name"],
                normalized_name=entry["name"].lower(),
                category=entry["category"],
                source=entry["source"],
                sources=entry["sources"],
                confidence=entry["confidence"],
                evidence_ids=entry["evidence_ids"],
                repo_ids=entry["repo_ids"],
            )
        )
    db.flush()

    extracted_skills = []
    for entry in ordered:
        extracted_skills.append(
            {
                **entry,
                "evidence_titles": [
                    evidence_by_id[eid].title for eid in entry["evidence_ids"] if eid in evidence_by_id
                ],
            }
        )

    # Project summaries come from actual evidence and repository records.
    project_summaries: list[dict[str, Any]] = []
    for evidence in evidence_list:
        project_summaries.append(
            {
                "title": evidence.title,
                "category": evidence.category,
                "summary": _first_sentences(evidence.description) or "No description was provided.",
                "skills": sorted(
                    set(evidence.skills or [])
                    | {item["name"] for item in extract_skills(evidence.title + " " + evidence.description)}
                ),
                "verification_status": evidence.verification_status,
                "source": evidence.source,
                "evidence_id": evidence.id,
                "repo_id": evidence.github_repo_id,
            }
        )
    linked_repo_ids = {evidence.github_repo_id for evidence in evidence_list if evidence.github_repo_id}
    for repo in repos:
        if repo.id in linked_repo_ids:
            continue
        project_summaries.append(
            {
                "title": f"GitHub repository: {repo.repo_name}",
                "category": "GitHub Repositories",
                "summary": _shorten(repo.description or f"Public repository analysed from GitHub metadata and README."),
                "skills": repo.inferred_skills or [],
                "verification_status": "AI_INFERRED",
                "source": "github",
                "evidence_id": None,
                "repo_id": repo.id,
            }
        )
    project_summaries, ollama_used = _maybe_ollama_summaries(project_summaries)

    # Deterministic recommendations based only on missing or weak inputs.
    recommendations: list[str] = []
    if not evidence_list:
        recommendations.append("Add your first evidence record with a clear description and a supporting document or link.")
    if not repos:
        recommendations.append("Analyse a public GitHub repository to add AI-inferred technology evidence.")
    if not candidate.resume_path:
        recommendations.append("Upload your resume so available resume text can be included in skill analysis.")
    if evidence_list and not any(e.category in {"Projects", "GitHub Repositories", "Portfolio Work"} for e in evidence_list):
        recommendations.append("Add a project, portfolio piece or GitHub repository to demonstrate applied skills.")
    if evidence_list and not any(e.verification_status == "ADMIN_VERIFIED" for e in evidence_list):
        recommendations.append("Request admin verification for your strongest evidence by keeping supporting documents complete.")
    self_reported_only = [
        item["name"]
        for item in ordered
        if item["source"] == "SELF_REPORTED" and not item["evidence_ids"] and not item["repo_ids"]
    ]
    for name in self_reported_only[:4]:
        recommendations.append(f"Add evidence that demonstrates {name}, because it is currently only listed on your profile.")
    if candidates_without_description(evidence_list):
        recommendations.append("Expand short evidence descriptions with the problem, your actions, tools used and outcomes.")
    if not recommendations:
        recommendations.append("Keep evidence current and add new verified work as you complete it.")

    categorized: dict[str, int] = {}
    for item in ordered:
        categorized[item["category"]] = categorized.get(item["category"], 0) + 1
    categorized = {key: categorized[key] for key in CATEGORY_ORDER if key in categorized} | {
        key: value for key, value in categorized.items() if key not in CATEGORY_ORDER
    }

    result: dict[str, Any] = {
        "engine": "rule-based + optional Ollama summary refinement" if ollama_used else "rule-based NLP (local, deterministic)",
        "generated_at": datetime.now(UTC),
        "total_skills": len(extracted_skills),
        "categorized": categorized,
        "extracted_skills": extracted_skills,
        "project_summaries": project_summaries,
        "recommendations": recommendations,
        "inputs": {
            "profile_technical_skills": len(candidate.technical_skills or []),
            "profile_soft_skills": len(candidate.soft_skills or []),
            "evidence_records": len(evidence_list),
            "github_repositories": len(repos),
            "resume_text_available": bool(resume_chars),
            "resume_characters": resume_chars,
            "ollama_enabled": settings.ollama_enabled,
            "ollama_used": ollama_used,
        },
    }
    if commit:
        db.commit()
    return result


def candidates_without_description(evidence_list: list[Evidence]) -> bool:
    return any(len((item.description or "").strip()) < 60 and item.source == "manual" for item in evidence_list)
