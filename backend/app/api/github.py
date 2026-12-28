from datetime import date

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.deps import require_candidate
from app.database.session import get_db
from app.models import Evidence, GitHubRepository, User
from app.schemas import GitHubAnalysisOut, GitHubAnalyzeRequest, MessageOut
from app.services.common import create_notification, get_candidate_profile, log_audit
from app.services.github_service import GitHubError, analyze_repository
from app.services.scoring_service import compute_score

router = APIRouter(prefix="/api/github", tags=["github"])


def _repo_payload(repo: GitHubRepository, evidence_id: int | None = None) -> dict:
    return {
        "id": repo.id,
        "candidate_id": repo.candidate_id,
        "repo_url": repo.repo_url,
        "owner": repo.owner,
        "repo_name": repo.repo_name,
        "description": repo.description,
        "languages": repo.languages or {},
        "stars": repo.stars,
        "forks": repo.forks,
        "default_branch": repo.default_branch,
        "html_url": repo.html_url,
        "readme_excerpt": repo.readme_excerpt,
        "structure": repo.structure or [],
        "technologies": repo.technologies or [],
        "inferred_skills": repo.inferred_skills or [],
        "analysis_note": repo.analysis_note,
        "analyzed_at": repo.analyzed_at,
        "evidence_id": evidence_id,
    }


@router.post("/analyze", response_model=GitHubAnalysisOut, status_code=status.HTTP_201_CREATED)
def analyze_github_repo(
    payload: GitHubAnalyzeRequest, user: User = Depends(require_candidate), db: Session = Depends(get_db)
):
    profile = get_candidate_profile(db, user)
    try:
        result = analyze_repository(payload.repo_url)
    except GitHubError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from None

    repo = (
        db.query(GitHubRepository)
        .filter(GitHubRepository.candidate_id == profile.id, GitHubRepository.repo_url == result["repo_url"])
        .first()
    )
    if repo is None:
        repo = GitHubRepository(candidate_id=profile.id, repo_url=result["repo_url"], owner=result["owner"], repo_name=result["repo_name"])
        db.add(repo)
    for field in (
        "owner",
        "repo_name",
        "description",
        "languages",
        "stars",
        "forks",
        "default_branch",
        "html_url",
        "readme_excerpt",
        "structure",
        "technologies",
        "inferred_skills",
        "analysis_note",
    ):
        setattr(repo, field, result[field])
    db.flush()

    evidence = (
        db.query(Evidence)
        .filter(Evidence.candidate_id == profile.id, Evidence.github_repo_id == repo.id)
        .first()
    )
    languages_text = ", ".join(list((repo.languages or {}).keys())[:8]) or "none reported"
    skills_text = ", ".join(repo.inferred_skills[:12]) or "none detected"
    evidence_description = (
        f"Public repository analysis generated from GitHub metadata, README and root file names. "
        f"Languages reported: {languages_text}. Inferred skills: {skills_text}. "
        "This analysis does not confirm authorship or the candidate's role in the repository."
    )
    if repo.description:
        evidence_description += f" Repository description: {repo.description}"
    if evidence is None:
        evidence = Evidence(
            candidate_id=profile.id,
            title="GitHub repository analysis",
            category="GitHub Repositories",
            source="github",
            github_repo_id=repo.id,
            verification_status="AI_INFERRED",
            date=date.today(),
            external_url=repo.html_url,
            description=evidence_description,
            skills=list(repo.inferred_skills or []),
        )
        db.add(evidence)
    else:
        # Re-analysis changes the evidence content, so it always returns to AI-Inferred.
        evidence.description = evidence_description
        evidence.skills = list(repo.inferred_skills or [])
        evidence.external_url = repo.html_url
        evidence.verification_status = "AI_INFERRED"
        evidence.flagged = False
        evidence.flag_reason = ""
        evidence.date = date.today()
    db.flush()
    compute_score(db, profile, record_history=True, commit=False)
    create_notification(
        db,
        user.id,
        "GitHub repository analysed",
        f"Repository analysis was saved with {len(repo.inferred_skills)} inferred skill(s). "
        "It is labelled AI-Inferred and does not prove authorship.",
        "success",
        "/candidate/github",
    )
    log_audit(
        db,
        user,
        "github.analyzed",
        "github_repository",
        repo.id,
        {"repo": f"{repo.owner}/{repo.repo_name}", "inferred_skills": len(repo.inferred_skills), "evidence_id": evidence.id},
    )
    db.commit()
    db.refresh(repo)
    db.refresh(evidence)
    return _repo_payload(repo, evidence.id)


@router.get("", response_model=list[GitHubAnalysisOut])
def list_github_repos(user: User = Depends(require_candidate), db: Session = Depends(get_db)):
    profile = get_candidate_profile(db, user)
    repos = (
        db.query(GitHubRepository)
        .filter(GitHubRepository.candidate_id == profile.id)
        .order_by(GitHubRepository.analyzed_at.desc())
        .all()
    )
    evidence_by_repo = {
        evidence.github_repo_id: evidence.id
        for evidence in db.query(Evidence).filter(Evidence.candidate_id == profile.id, Evidence.github_repo_id.isnot(None)).all()
    }
    return [_repo_payload(repo, evidence_by_repo.get(repo.id)) for repo in repos]


@router.delete("/{repo_id}", response_model=MessageOut)
def delete_github_repo(repo_id: int, user: User = Depends(require_candidate), db: Session = Depends(get_db)):
    profile = get_candidate_profile(db, user)
    repo = db.query(GitHubRepository).filter(GitHubRepository.id == repo_id, GitHubRepository.candidate_id == profile.id).first()
    if repo is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="GitHub analysis not found.")
    linked = db.query(Evidence).filter(Evidence.candidate_id == profile.id, Evidence.github_repo_id == repo.id).all()
    for evidence in linked:
        db.delete(evidence)
    repo_name = f"{repo.owner}/{repo.repo_name}"
    db.flush()
    evidence_ids = [item.id for item in linked]
    db.delete(repo)
    db.flush()
    compute_score(db, profile, record_history=True, commit=False)
    create_notification(
        db, user.id, "GitHub analysis removed", f"Analysis for {repo_name} and its linked evidence were removed.", "info", "/candidate/github"
    )
    log_audit(db, user, "github.removed", "github_repository", repo_id, {"repo": repo_name, "evidence_ids": evidence_ids})
    db.commit()
    return {"message": "GitHub analysis removed."}
