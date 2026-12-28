from __future__ import annotations

from datetime import date as date_type
from datetime import datetime
from typing import Any, Literal
from urllib.parse import urlparse

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

from app.services.skills_engine import split_skills

EVIDENCE_CATEGORIES = [
    "Projects",
    "GitHub Repositories",
    "Hackathons",
    "Internships",
    "Certifications",
    "Technical Competitions",
    "Research Work",
    "Portfolio Work",
    "Other Achievements",
]

VERIFICATION_STATUSES = ["SELF_REPORTED", "AI_INFERRED", "ADMIN_VERIFIED"]


def _check_url(value: str, field_name: str = "URL") -> str:
    value = (value or "").strip()
    if not value:
        return ""
    parsed = urlparse(value)
    if parsed.scheme not in {"http", "https"} or not parsed.netloc:
        raise ValueError(f"{field_name} must start with http:// or https://")
    if len(value) > 500:
        raise ValueError(f"{field_name} is too long")
    return value


class MessageOut(BaseModel):
    message: str


# ---------------- Auth ----------------
class RegisterRequest(BaseModel):
    role: Literal["candidate", "recruiter"]
    email: EmailStr
    password: str = Field(min_length=6, max_length=128)
    full_name: str = Field(min_length=2, max_length=160)
    company: str = Field(default="", max_length=160)
    designation: str = Field(default="", max_length=160)
    phone: str = Field(default="", max_length=40)

    @field_validator("full_name")
    @classmethod
    def clean_name(cls, value: str) -> str:
        value = " ".join(value.split())
        if len(value) < 2:
            raise ValueError("Full name is too short")
        return value


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class UserOut(BaseModel):
    id: int
    email: str
    role: str
    is_active: bool
    full_name: str = ""
    company: str = ""
    designation: str = ""
    phone: str = ""
    candidate_profile_id: int | None = None
    public_id: str | None = None
    created_at: datetime | None = None


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


# ---------------- Candidate profile ----------------
class CandidateProfileBase(BaseModel):
    full_name: str = Field(default="", max_length=160)
    headline: str = Field(default="", max_length=200)
    phone: str = Field(default="", max_length=40)
    location: str = Field(default="", max_length=160)
    career_objective: str = Field(default="", max_length=2000)
    education: str = Field(default="", max_length=200)
    degree: str = Field(default="", max_length=160)
    department: str = Field(default="", max_length=160)
    graduation_year: int | None = Field(default=None, ge=1950, le=2040)
    technical_skills: list[str] = Field(default_factory=list)
    soft_skills: list[str] = Field(default_factory=list)
    github_url: str = ""
    linkedin_url: str = ""
    portfolio_url: str = ""

    @field_validator("technical_skills", "soft_skills", mode="before")
    @classmethod
    def clean_skills(cls, value: Any) -> list[str]:
        return split_skills(value or [])[:40]

    @field_validator("github_url", "linkedin_url", "portfolio_url")
    @classmethod
    def check_urls(cls, value: str) -> str:
        return _check_url(value)


class CandidateProfileUpdate(BaseModel):
    full_name: str | None = Field(default=None, max_length=160)
    headline: str | None = Field(default=None, max_length=200)
    phone: str | None = Field(default=None, max_length=40)
    location: str | None = Field(default=None, max_length=160)
    career_objective: str | None = Field(default=None, max_length=2000)
    education: str | None = Field(default=None, max_length=200)
    degree: str | None = Field(default=None, max_length=160)
    department: str | None = Field(default=None, max_length=160)
    graduation_year: int | None = Field(default=None, ge=1950, le=2040)
    technical_skills: list[str] | None = None
    soft_skills: list[str] | None = None
    github_url: str | None = None
    linkedin_url: str | None = None
    portfolio_url: str | None = None

    @field_validator("technical_skills", "soft_skills", mode="before")
    @classmethod
    def clean_skills(cls, value: Any) -> list[str] | None:
        if value is None:
            return None
        return split_skills(value)[:40]

    @field_validator("github_url", "linkedin_url", "portfolio_url")
    @classmethod
    def check_urls(cls, value: str | None) -> str | None:
        if value is None:
            return None
        return _check_url(value)

    @field_validator("full_name")
    @classmethod
    def clean_name(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = " ".join(value.split())
        if cleaned and len(cleaned) < 2:
            raise ValueError("Full name is too short")
        return cleaned


class CandidateProfileOut(BaseModel):
    id: int
    user_id: int
    email: str
    public_id: str
    full_name: str
    headline: str
    phone: str
    location: str
    career_objective: str
    education: str
    degree: str
    department: str
    graduation_year: int | None
    technical_skills: list[str]
    soft_skills: list[str]
    github_url: str
    linkedin_url: str
    portfolio_url: str
    resume_filename: str
    has_resume: bool
    resume_text_available: bool
    public_sharing: bool
    share_token: str | None
    completion: int
    created_at: datetime
    updated_at: datetime


# ---------------- Evidence ----------------
class EvidenceCreate(BaseModel):
    title: str = Field(min_length=2, max_length=200)
    category: Literal[
        "Projects",
        "GitHub Repositories",
        "Hackathons",
        "Internships",
        "Certifications",
        "Technical Competitions",
        "Research Work",
        "Portfolio Work",
        "Other Achievements",
    ]
    description: str = Field(min_length=5, max_length=5000)
    skills: list[str] = Field(default_factory=list)
    date: date_type | None = None
    external_url: str = ""

    @field_validator("title", "description")
    @classmethod
    def clean_text(cls, value: str) -> str:
        return " ".join(value.split())

    @field_validator("skills", mode="before")
    @classmethod
    def clean_skills(cls, value: Any) -> list[str]:
        return split_skills(value or [])[:25]

    @field_validator("external_url")
    @classmethod
    def check_url(cls, value: str) -> str:
        return _check_url(value)


class EvidenceUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=2, max_length=200)
    category: Literal[
        "Projects",
        "GitHub Repositories",
        "Hackathons",
        "Internships",
        "Certifications",
        "Technical Competitions",
        "Research Work",
        "Portfolio Work",
        "Other Achievements",
    ] | None = None
    description: str | None = Field(default=None, min_length=5, max_length=5000)
    skills: list[str] | None = None
    date: date_type | None = None
    external_url: str | None = None

    @field_validator("title", "description")
    @classmethod
    def clean_text(cls, value: str | None) -> str | None:
        if value is None:
            return None
        return " ".join(value.split())

    @field_validator("skills", mode="before")
    @classmethod
    def clean_skills(cls, value: Any) -> list[str] | None:
        if value is None:
            return None
        return split_skills(value)[:25]

    @field_validator("external_url")
    @classmethod
    def check_url(cls, value: str | None) -> str | None:
        if value is None:
            return None
        return _check_url(value)


class EvidenceDocumentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    filename: str
    content_type: str
    size: int
    uploaded_at: datetime


class VerificationReviewOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    decision: str
    notes: str
    created_at: datetime
    admin_name: str = ""


class EvidenceOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    candidate_id: int
    title: str
    category: str
    description: str
    skills: list[str]
    date: date_type | None
    external_url: str
    source: str
    github_repo_id: int | None
    verification_status: str
    flagged: bool
    flag_reason: str
    created_at: datetime
    updated_at: datetime
    documents: list[EvidenceDocumentOut] = Field(default_factory=list)


# ---------------- GitHub ----------------
class GitHubAnalyzeRequest(BaseModel):
    repo_url: str = Field(min_length=10, max_length=500)


class GitHubAnalysisOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    candidate_id: int
    repo_url: str
    owner: str
    repo_name: str
    description: str
    languages: dict[str, Any]
    stars: int
    forks: int
    default_branch: str
    html_url: str
    readme_excerpt: str
    structure: list[str]
    technologies: list[str]
    inferred_skills: list[str]
    analysis_note: str
    analyzed_at: datetime
    evidence_id: int | None = None


# ---------------- AI ----------------
class ExtractedSkillOut(BaseModel):
    name: str
    category: str
    source: str
    sources: list[str]
    confidence: float
    evidence_ids: list[int]
    repo_ids: list[int]
    evidence_titles: list[str] = Field(default_factory=list)


class ProjectSummaryOut(BaseModel):
    title: str
    category: str
    summary: str
    skills: list[str]
    verification_status: str
    source: str
    evidence_id: int | None = None
    repo_id: int | None = None


class AIAnalysisOut(BaseModel):
    engine: str
    generated_at: datetime
    total_skills: int
    categorized: dict[str, int]
    extracted_skills: list[ExtractedSkillOut]
    project_summaries: list[ProjectSummaryOut]
    recommendations: list[str]
    inputs: dict[str, Any]


# ---------------- Scoring ----------------
class ScoreOut(BaseModel):
    candidate_id: int
    overall: float
    evidence_coverage: float
    skill_relevance: float
    verification_quality: float
    project_depth: float
    breakdown: dict[str, Any]
    reasons: list[str]
    contributing_evidence: list[dict[str, Any]]
    weights: dict[str, float]
    computed_at: datetime
    disclaimer: str = (
        "The Proof-of-Work score summarises submitted evidence only. It is not a definitive "
        "measure of ability and must not be used as an automated hiring decision."
    )


class ScoreHistoryOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    overall: float
    evidence_coverage: float
    skill_relevance: float
    verification_quality: float
    project_depth: float
    evidence_count: int
    computed_at: datetime


class ScoringConfigOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    evidence_coverage_weight: float
    skill_relevance_weight: float
    verification_quality_weight: float
    project_depth_weight: float
    updated_at: datetime


class ScoringConfigUpdate(BaseModel):
    evidence_coverage_weight: float = Field(ge=0, le=100)
    skill_relevance_weight: float = Field(ge=0, le=100)
    verification_quality_weight: float = Field(ge=0, le=100)
    project_depth_weight: float = Field(ge=0, le=100)


# ---------------- Passport ----------------
class PassportSharingUpdate(BaseModel):
    public_sharing: bool


class PassportOut(BaseModel):
    passport_number: str | None = None
    issued_at: datetime | None = None
    updated_at: datetime | None = None
    has_pdf: bool = False
    public_sharing: bool = False
    share_token: str | None = None
    public_url: str | None = None
    snapshot: dict[str, Any]
    disclaimer: str = (
        "This passport is a candidate-controlled summary of submitted evidence. AI-assisted "
        "signals are labelled. Verification confirms document review by an administrator, not employment history."
    )


# ---------------- Jobs ----------------
class JobBase(BaseModel):
    title: str = Field(min_length=2, max_length=180)
    company: str = Field(default="", max_length=180)
    description: str = Field(default="", max_length=6000)
    location: str = Field(default="", max_length=160)
    job_type: str = Field(default="Full-time", max_length=40)
    experience_min: int = Field(default=0, ge=0, le=50)
    experience_max: int = Field(default=0, ge=0, le=50)
    required_skills: list[str] = Field(default_factory=list)

    @field_validator("required_skills", mode="before")
    @classmethod
    def clean_skills(cls, value: Any) -> list[str]:
        return split_skills(value or [])[:30]

    @field_validator("description", "title", "company", "location")
    @classmethod
    def clean_text(cls, value: str) -> str:
        return " ".join((value or "").split())


class JobCreate(JobBase):
    pass


class JobUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=2, max_length=180)
    company: str | None = Field(default=None, max_length=180)
    description: str | None = Field(default=None, max_length=6000)
    location: str | None = Field(default=None, max_length=160)
    job_type: str | None = Field(default=None, max_length=40)
    experience_min: int | None = Field(default=None, ge=0, le=50)
    experience_max: int | None = Field(default=None, ge=0, le=50)
    required_skills: list[str] | None = None

    @field_validator("required_skills", mode="before")
    @classmethod
    def clean_skills(cls, value: Any) -> list[str] | None:
        if value is None:
            return None
        return split_skills(value)[:30]


class JobOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    recruiter_id: int
    title: str
    company: str
    description: str
    location: str
    job_type: str
    experience_min: int
    experience_max: int
    required_skills: list[str]
    created_at: datetime
    updated_at: datetime
    applications_shortlisted: int = 0


# ---------------- Recruiter ----------------
class ShortlistCreate(BaseModel):
    candidate_id: int
    job_id: int | None = None
    status: Literal["SHORTLISTED", "REVIEWING", "INTERVIEW", "OFFER", "REJECTED"] = "SHORTLISTED"


class ShortlistUpdate(BaseModel):
    status: Literal["SHORTLISTED", "REVIEWING", "INTERVIEW", "OFFER", "REJECTED"]
    job_id: int | None = None


class NoteCreate(BaseModel):
    candidate_id: int
    job_id: int | None = None
    content: str = Field(min_length=1, max_length=3000)


class NoteUpdate(BaseModel):
    content: str = Field(min_length=1, max_length=3000)


class RevealRequestCreate(BaseModel):
    candidate_id: int
    job_id: int | None = None
    reason: str = Field(min_length=10, max_length=1000)


class RecruiterProfileUpdate(BaseModel):
    full_name: str | None = Field(default=None, max_length=160)
    company: str | None = Field(default=None, max_length=160)
    designation: str | None = Field(default=None, max_length=160)
    phone: str | None = Field(default=None, max_length=40)


# ---------------- Admin ----------------
class UserStatusUpdate(BaseModel):
    is_active: bool


class VerificationDecision(BaseModel):
    decision: Literal["APPROVED", "REJECTED"]
    notes: str = Field(default="", max_length=2000)


class FlagUpdate(BaseModel):
    flagged: bool
    reason: str = Field(default="", max_length=1000)


class RevealReview(BaseModel):
    decision: Literal["APPROVED", "REJECTED"]
    admin_note: str = Field(default="", max_length=1000)


# ---------------- Notifications ----------------
class NotificationOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    message: str
    type: str
    link: str
    is_read: bool
    created_at: datetime
