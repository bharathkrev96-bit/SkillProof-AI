from __future__ import annotations

from datetime import UTC, datetime
from html import escape
from pathlib import Path
from typing import Any

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_LEFT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from app.core.config import settings
from app.models import CandidateProfile, CandidateSkill, Evidence, GitHubRepository, SkillPassport
from app.services.common import profile_completion, utcnow
from app.services.scoring_service import DISCLAIMER, compute_score, score_to_dict

NAVY = colors.HexColor("#0B1020")
CARD = colors.HexColor("#141B34")
PURPLE = colors.HexColor("#8B5CF6")
LIGHT = colors.HexColor("#E5E7EB")
MUTED = colors.HexColor("#A5B4CF")
WHITE = colors.white

PASSPORT_DISCLAIMER = (
    "This passport is a candidate-controlled summary of submitted evidence. AI-assisted signals are labelled. "
    "Verification confirms document review by an administrator, not employment history."
)


def build_passport_snapshot(db, candidate: CandidateProfile) -> dict[str, Any]:
    score = compute_score(db, candidate, record_history=False, commit=False)
    db.flush()
    evidence_list = (
        db.query(Evidence).filter(Evidence.candidate_id == candidate.id).order_by(Evidence.created_at.desc()).all()
    )
    repos = (
        db.query(GitHubRepository)
        .filter(GitHubRepository.candidate_id == candidate.id)
        .order_by(GitHubRepository.analyzed_at.desc())
        .all()
    )
    skills = sorted(
        db.query(CandidateSkill).filter(CandidateSkill.candidate_id == candidate.id).all(),
        key=lambda item: (-item.confidence, item.name),
    )

    snapshot: dict[str, Any] = {
        "generated_at": datetime.now(UTC).isoformat(),
        "public_id": candidate.public_id,
        "profile": {
            "full_name": candidate.full_name,
            "headline": candidate.headline,
            "location": candidate.location,
            "career_objective": candidate.career_objective,
            "education": candidate.education,
            "degree": candidate.degree,
            "department": candidate.department,
            "graduation_year": candidate.graduation_year,
            "technical_skills": candidate.technical_skills or [],
            "soft_skills": candidate.soft_skills or [],
            "github_url": candidate.github_url,
            "linkedin_url": candidate.linkedin_url,
            "portfolio_url": candidate.portfolio_url,
            "profile_completion": profile_completion(candidate),
        },
        "skills": [
            {
                "name": skill.name,
                "category": skill.category,
                "source": skill.source,
                "sources": skill.sources,
                "confidence": skill.confidence,
                "evidence_ids": skill.evidence_ids,
                "repo_ids": skill.repo_ids,
            }
            for skill in skills
        ],
        "evidence": [
            {
                "id": item.id,
                "title": item.title,
                "category": item.category,
                "description": item.description,
                "skills": item.skills or [],
                "date": item.date.isoformat() if item.date else None,
                "external_url": item.external_url,
                "source": item.source,
                "verification_status": item.verification_status,
                "document_count": len(item.documents),
                "created_at": item.created_at.isoformat() if item.created_at else None,
            }
            for item in evidence_list
        ],
        "repositories": [
            {
                "repo_name": repo.repo_name,
                "owner": repo.owner,
                "html_url": repo.html_url,
                "description": repo.description,
                "languages": repo.languages,
                "stars": repo.stars,
                "forks": repo.forks,
                "inferred_skills": repo.inferred_skills,
                "technologies": repo.technologies,
                "analyzed_at": repo.analyzed_at.isoformat() if repo.analyzed_at else None,
            }
            for repo in repos
        ],
        "score": score_to_dict(score) | {"computed_at": score.computed_at.isoformat()},
        "verification_summary": {
            "self_reported": sum(1 for e in evidence_list if e.verification_status == "SELF_REPORTED"),
            "ai_inferred": sum(1 for e in evidence_list if e.verification_status == "AI_INFERRED"),
            "admin_verified": sum(1 for e in evidence_list if e.verification_status == "ADMIN_VERIFIED"),
            "evidence_total": len(evidence_list),
        },
        "disclaimer": PASSPORT_DISCLAIMER,
    }
    return snapshot


def passport_number_for(candidate: CandidateProfile) -> str:
    suffix = candidate.public_id.replace("SP-", "")
    return f"PP-{suffix}"


def ensure_passport(db, candidate: CandidateProfile) -> SkillPassport:
    passport = db.query(SkillPassport).filter(SkillPassport.candidate_id == candidate.id).first()
    if passport is None:
        passport = SkillPassport(
            candidate_id=candidate.id,
            passport_number=passport_number_for(candidate),
            issued_at=utcnow(),
            snapshot={},
        )
        db.add(passport)
        db.flush()
    return passport


def refresh_passport(db, candidate: CandidateProfile, create: bool = True) -> SkillPassport | None:
    passport = db.query(SkillPassport).filter(SkillPassport.candidate_id == candidate.id).first()
    if passport is None and not create:
        return None
    passport = ensure_passport(db, candidate)
    passport.snapshot = build_passport_snapshot(db, candidate)
    passport.updated_at = utcnow()
    return passport


def _p(text: str, style: ParagraphStyle) -> Paragraph:
    return Paragraph(escape(text or "").replace("\n", "<br/>"), style)


def generate_passport_pdf(snapshot: dict[str, Any], candidate_id: int) -> str:
    """Create a PDF passport and return its file path relative to the upload directory."""
    output_dir = settings.upload_path / "passports"
    output_dir.mkdir(parents=True, exist_ok=True)
    filename = f"skill-passport-{candidate_id}.pdf"
    full_path = output_dir / filename

    doc = SimpleDocTemplate(
        str(full_path),
        pagesize=A4,
        leftMargin=16 * mm,
        rightMargin=16 * mm,
        topMargin=14 * mm,
        bottomMargin=14 * mm,
        title="SkillProof AI - Skill Passport",
        author="SkillProof AI",
    )
    styles = getSampleStyleSheet()
    title = ParagraphStyle("SPTitle", parent=styles["Title"], fontName="Helvetica-Bold", fontSize=22, leading=26, textColor=WHITE, alignment=TA_LEFT, spaceAfter=2)
    subtitle = ParagraphStyle("SPSub", parent=styles["Normal"], fontName="Helvetica", fontSize=9.5, leading=13, textColor=MUTED, alignment=TA_LEFT)
    h2 = ParagraphStyle("SPH2", parent=styles["Heading2"], fontName="Helvetica-Bold", fontSize=12, leading=15, textColor=PURPLE, spaceBefore=10, spaceAfter=4)
    body = ParagraphStyle("SPBody", parent=styles["Normal"], fontName="Helvetica", fontSize=9, leading=12.5, textColor=LIGHT)
    small = ParagraphStyle("SPSmall", parent=styles["Normal"], fontName="Helvetica", fontSize=7.6, leading=10.5, textColor=MUTED)
    label = ParagraphStyle("SPLabel", parent=styles["Normal"], fontName="Helvetica-Bold", fontSize=7, leading=9, textColor=MUTED)
    value = ParagraphStyle("SPValue", parent=styles["Normal"], fontName="Helvetica", fontSize=9, leading=12, textColor=WHITE)
    big_score = ParagraphStyle("SPBig", parent=styles["Normal"], fontName="Helvetica-Bold", fontSize=30, leading=33, textColor=WHITE, alignment=TA_CENTER)

    story: list[Any] = []

    header = Table(
        [
            [_p("SKILLPROOF AI", label), _p("SKILL PASSPORT", label)],
            [_p("Skill Passport", title), _p(snapshot.get("public_id", ""), subtitle)],
            [_p("Hire the Work, Not the Name.", subtitle), ""],
        ],
        colWidths=[112 * mm, 60 * mm],
    )
    header.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), CARD),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("LEFTPADDING", (0, 0), (-1, -1), 12),
                ("RIGHTPADDING", (0, 0), (-1, -1), 12),
                ("TOPPADDING", (0, 0), (-1, -1), 8),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
                ("LINEBELOW", (0, -1), (-1, -1), 2, PURPLE),
            ]
        )
    )
    story += [header, Spacer(1, 7 * mm)]

    profile = snapshot.get("profile", {})
    name = profile.get("full_name") or "Unnamed candidate"
    details = [
        [_p("CANDIDATE", label), _p("PROFESSIONAL SUMMARY", label)],
        [_p(name, value), _p(profile.get("headline") or "No headline provided.", body)],
        [_p("PUBLIC ID", label), _p("", small)],
        [_p(snapshot.get("public_id", ""), value), _p(profile.get("career_objective") or "No career objective provided.", body)],
    ]
    info = Table(details, colWidths=[62 * mm, 110 * mm])
    info.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), NAVY),
                ("BOX", (0, 0), (-1, -1), 0.5, colors.HexColor("#263050")),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("LEFTPADDING", (0, 0), (-1, -1), 10),
                ("RIGHTPADDING", (0, 0), (-1, -1), 10),
                ("TOPPADDING", (0, 0), (-1, -1), 4),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
            ]
        )
    )
    story += [info, Spacer(1, 4 * mm)]

    education_parts = [
        profile.get("education"),
        profile.get("degree"),
        profile.get("department"),
        str(profile.get("graduation_year")) if profile.get("graduation_year") else "",
    ]
    education_text = " | ".join(part for part in education_parts if part) or "Not provided"
    links = [
        ("GitHub", profile.get("github_url")),
        ("LinkedIn", profile.get("linkedin_url")),
        ("Portfolio", profile.get("portfolio_url")),
    ]
    link_text = "  |  ".join(f"{name_}: {url}" for name_, url in links if url) or "No links provided"
    story += [
        _p("Education", h2),
        _p(education_text, body),
        _p("Location", h2),
        _p(profile.get("location") or "Not provided", body),
        _p("Links", h2),
        _p(link_text, small),
    ]

    score = snapshot.get("score", {})
    story += [_p("Proof-of-Work Score", h2)]
    score_table = Table(
        [
            [_p(f"{float(score.get('overall', 0)):.1f}", big_score), _p("OUT OF 100", label)],
            [
                _p(
                    "Evidence Coverage: {ec:.1f} / {ecw:g}\nSkill Relevance: {sr:.1f} / {srw:g}\n"
                    "Verification Quality: {vq:.1f} / {vqw:g}\nProject Depth: {pd:.1f} / {pdw:g}".format(
                        ec=score.get("evidence_coverage", 0),
                        ecw=score.get("weights", {}).get("evidence_coverage", 0),
                        sr=score.get("skill_relevance", 0),
                        srw=score.get("weights", {}).get("skill_relevance", 0),
                        vq=score.get("verification_quality", 0),
                        vqw=score.get("weights", {}).get("verification_quality", 0),
                        pd=score.get("project_depth", 0),
                        pdw=score.get("weights", {}).get("project_depth", 0),
                    ),
                    body,
                ),
                "",
            ],
        ],
        colWidths=[36 * mm, 136 * mm],
    )
    score_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), CARD),
                ("BOX", (0, 0), (-1, -1), 0.5, colors.HexColor("#3B2A6B")),
                ("SPAN", (0, 0), (0, 1)),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                ("ALIGN", (0, 0), (0, -1), "CENTER"),
                ("LEFTPADDING", (0, 0), (-1, -1), 10),
                ("RIGHTPADDING", (0, 0), (-1, -1), 10),
                ("TOPPADDING", (0, 0), (-1, -1), 8),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 8),
            ]
        )
    )
    story += [score_table, Spacer(1, 2 * mm), _p(DISCLAIMER, small)]

    verification = snapshot.get("verification_summary", {})
    story += [
        _p("Verification Summary", h2),
        _p(
            f"{verification.get('evidence_total', 0)} evidence record(s): "
            f"{verification.get('admin_verified', 0)} admin-verified, "
            f"{verification.get('ai_inferred', 0)} AI-inferred, "
            f"{verification.get('self_reported', 0)} self-reported.",
            body,
        ),
    ]

    skills = snapshot.get("skills", [])
    story += [_p("Demonstrated Skills", h2)]
    if skills:
        rows = [[_p("SKILL", label), _p("CATEGORY", label), _p("STATUS", label), _p("STRENGTH", label)]]
        for skill in skills[:30]:
            rows.append(
                [
                    _p(skill.get("name", ""), value),
                    _p(skill.get("category", ""), small),
                    _p(str(skill.get("source", "")).replace("_", " ").title(), small),
                    _p(f"{float(skill.get('confidence', 0)):.0f}%", small),
                ]
            )
        skill_table = Table(rows, colWidths=[58 * mm, 52 * mm, 38 * mm, 24 * mm], repeatRows=1)
        skill_table.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, 0), CARD),
                    ("ROWBACKGROUNDS", (0, 1), (-1, -1), [NAVY, colors.HexColor("#101731")]),
                    ("LINEBELOW", (0, 0), (-1, -1), 0.3, colors.HexColor("#263050")),
                    ("VALIGN", (0, 0), (-1, -1), "TOP"),
                    ("LEFTPADDING", (0, 0), (-1, -1), 6),
                    ("RIGHTPADDING", (0, 0), (-1, -1), 6),
                    ("TOPPADDING", (0, 0), (-1, -1), 3),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 3),
                ]
            )
        )
        story.append(skill_table)
    else:
        story.append(_p("No skills have been extracted yet.", body))

    evidence_list = snapshot.get("evidence", [])
    story += [_p("Evidence Portfolio", h2)]
    if evidence_list:
        for index, item in enumerate(evidence_list, start=1):
            status = str(item.get("verification_status", "")).replace("_", " ").title()
            title_text = f"{index}. {item.get('title', '')}  [{status}]"
            desc = item.get("description", "")
            if len(desc) > 360:
                desc = desc[:357].rstrip() + "..."
            meta = item.get("category", "")
            if item.get("date"):
                meta += f" | {item['date']}"
            if item.get("external_url"):
                meta += f" | {item['external_url']}"
            story += [_p(title_text, value), _p(meta, small), _p(desc, body), Spacer(1, 2.5 * mm)]
    else:
        story.append(_p("No evidence records have been submitted yet.", body))

    repos = snapshot.get("repositories", [])
    if repos:
        story += [_p("GitHub Repository Analysis", h2)]
        for repo in repos:
            langs = ", ".join((repo.get("languages") or {}).keys()) or "not reported by GitHub"
            story += [
                _p(f"{repo.get('owner', '')}/{repo.get('repo_name', '')}  -  {repo.get('stars', 0)} star(s)", value),
                _p(f"Languages: {langs}. Inferred skills: {', '.join(repo.get('inferred_skills') or []) or 'none'}.", body),
                _p(str(repo.get("html_url", "")), small),
                Spacer(1, 2 * mm),
            ]

    story += [
        Spacer(1, 4 * mm),
        _p(
            f"Passport number: {snapshot.get('passport_number', 'Assigned on issue')}  |  "
            f"Generated: {snapshot.get('generated_at', '')[:10]}  |  "
            f"Public sharing: {'Enabled by candidate' if snapshot.get('public_sharing') else 'Disabled'}",
            small,
        ),
        _p(PASSPORT_DISCLAIMER, small),
        _p("SkillProof AI - Proof over pedigree. Skills over college names. Evidence over claims.", small),
    ]

    def _background(canvas, doc_):
        canvas.saveState()
        canvas.setFillColor(NAVY)
        canvas.rect(0, 0, A4[0], A4[1], fill=1, stroke=0)
        canvas.setFillColor(PURPLE)
        canvas.rect(0, A4[1] - 3, A4[0], 3, fill=1, stroke=0)
        canvas.setFont("Helvetica", 7)
        canvas.setFillColor(MUTED)
        canvas.drawRightString(A4[0] - 16 * mm, 8 * mm, f"SkillProof AI | Page {doc_.page}")
        canvas.restoreState()

    doc.build(story, onFirstPage=_background, onLaterPages=_background)
    return f"passports/{filename}"
