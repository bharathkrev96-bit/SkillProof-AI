from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.deps import get_current_user, require_recruiter
from app.database.session import get_db
from app.models import Job, JobSkill, Shortlist, Skill, User
from app.schemas import JobCreate, JobOut, JobUpdate, MessageOut
from app.services.common import job_to_dict, log_audit
from app.services.skills_engine import canonicalize_skill

router = APIRouter(prefix="/api/jobs", tags=["jobs"])


def _sync_job_skills(db: Session, job: Job, skills: list[str]) -> None:
    db.query(JobSkill).filter(JobSkill.job_id == job.id).delete(synchronize_session=False)
    db.flush()
    catalog = {skill.name.lower(): skill.id for skill in db.query(Skill).all()}
    seen: set[str] = set()
    for raw in skills:
        name, _category = canonicalize_skill(raw)
        key = name.lower()
        if not name or key in seen:
            continue
        seen.add(key)
        db.add(
            JobSkill(
                job_id=job.id,
                skill_id=catalog.get(key),
                skill_name=name,
                normalized_name=key,
                required=True,
            )
        )
    db.flush()


def _get_owned_job(db: Session, user: User, job_id: int) -> Job:
    job = db.query(Job).filter(Job.id == job_id).first()
    if job is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Job not found.")
    if job.recruiter_id != user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="You can only manage your own jobs.")
    return job


def _shortlist_count(db: Session, job_id: int) -> int:
    return db.query(Shortlist).filter(Shortlist.job_id == job_id).count()


@router.get("", response_model=list[JobOut])
def list_jobs(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    query = db.query(Job)
    if user.role == "recruiter":
        query = query.filter(Job.recruiter_id == user.id)
    elif user.role == "admin":
        pass
    jobs = query.order_by(Job.created_at.desc()).all()
    return [job_to_dict(job, _shortlist_count(db, job.id) if user.role == "recruiter" else 0) for job in jobs]


@router.get("/{job_id}", response_model=JobOut)
def get_job(job_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    job = db.query(Job).filter(Job.id == job_id).first()
    if job is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Job not found.")
    if user.role == "recruiter" and job.recruiter_id != user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="You can only view your own jobs.")
    return job_to_dict(job, _shortlist_count(db, job.id) if user.role == "recruiter" else 0)


@router.post("", response_model=JobOut, status_code=status.HTTP_201_CREATED)
def create_job(payload: JobCreate, user: User = Depends(require_recruiter), db: Session = Depends(get_db)):
    if not payload.required_skills:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Add at least one required skill.")
    if payload.experience_max < payload.experience_min:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Maximum experience cannot be less than minimum experience."
        )
    job = Job(
        recruiter_id=user.id,
        title=payload.title,
        company=payload.company,
        description=payload.description,
        location=payload.location,
        job_type=payload.job_type,
        experience_min=payload.experience_min,
        experience_max=payload.experience_max,
        required_skills=payload.required_skills,
    )
    db.add(job)
    db.flush()
    _sync_job_skills(db, job, payload.required_skills)
    log_audit(db, user, "job.created", "job", job.id, {"title": job.title, "required_skills": job.required_skills})
    db.commit()
    db.refresh(job)
    return job_to_dict(job, 0)


@router.put("/{job_id}", response_model=JobOut)
def update_job(job_id: int, payload: JobUpdate, user: User = Depends(require_recruiter), db: Session = Depends(get_db)):
    job = _get_owned_job(db, user, job_id)
    updates = payload.model_dump(exclude_unset=True)
    for field, value in updates.items():
        if field == "required_skills":
            if value is None:
                continue
            if not value:
                raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Add at least one required skill.")
            job.required_skills = value
        elif value is not None:
            setattr(job, field, value)
    if job.experience_max < job.experience_min:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Maximum experience cannot be less than minimum experience."
        )
    db.flush()
    if "required_skills" in updates:
        _sync_job_skills(db, job, job.required_skills or [])
    log_audit(db, user, "job.updated", "job", job.id, {"fields": sorted(updates.keys())})
    db.commit()
    db.refresh(job)
    return job_to_dict(job, _shortlist_count(db, job.id))


@router.delete("/{job_id}", response_model=MessageOut)
def delete_job(job_id: int, user: User = Depends(require_recruiter), db: Session = Depends(get_db)):
    job = _get_owned_job(db, user, job_id)
    title = job.title
    # Detach shortlist/note/reveal references explicitly so behaviour is the same on every database.
    for model in (Shortlist,):
        db.query(model).filter(model.job_id == job.id).update({model.job_id: None}, synchronize_session=False)
    from app.models import RecruiterNote, RevealRequest

    db.query(RecruiterNote).filter(RecruiterNote.job_id == job.id).update({RecruiterNote.job_id: None}, synchronize_session=False)
    db.query(RevealRequest).filter(RevealRequest.job_id == job.id).update({RevealRequest.job_id: None}, synchronize_session=False)
    db.delete(job)
    log_audit(db, user, "job.deleted", "job", job_id, {"title": title})
    db.commit()
    return {"message": "Job deleted."}
