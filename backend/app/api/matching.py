from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.deps import require_candidate
from app.database.session import get_db
from app.models import Job, User
from app.services.common import get_candidate_profile
from app.services.matching_service import build_skill_gap, gap_to_dict

router = APIRouter(prefix="/api/matching", tags=["matching"])


@router.get("/jobs")
def matching_jobs(user: User = Depends(require_candidate), db: Session = Depends(get_db)):
    candidate = get_candidate_profile(db, user)
    jobs = db.query(Job).order_by(Job.created_at.desc()).all()
    results = []
    for job in jobs:
        gap = build_skill_gap(db, candidate, job)
        results.append(
            {
                "job": gap["job"],
                "readiness_score": gap["readiness_score"],
                "readiness_indicator": gap["readiness_indicator"],
                "readiness_label": gap["readiness_label"],
                "matched_count": gap["matched_count"],
                "partial_count": gap["partial_count"],
                "missing_count": gap["missing_count"],
                "required_count": gap["required_count"],
            }
        )
    db.commit()
    return results


@router.get("/jobs/{job_id}")
def matching_job_detail(job_id: int, user: User = Depends(require_candidate), db: Session = Depends(get_db)):
    candidate = get_candidate_profile(db, user)
    job = db.query(Job).filter(Job.id == job_id).first()
    if job is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Job not found.")
    gap = build_skill_gap(db, candidate, job)
    db.commit()
    return gap_to_dict(gap)
