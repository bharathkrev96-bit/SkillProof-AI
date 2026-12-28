from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.deps import require_candidate
from app.database.session import get_db
from app.models import Score, ScoreHistory, User
from app.schemas import ScoreHistoryOut, ScoreOut
from app.services.common import get_candidate_profile
from app.services.scoring_service import compute_score, score_to_dict

router = APIRouter(prefix="/api/scoring", tags=["scoring"])


@router.get("/me", response_model=ScoreOut)
def my_score(user: User = Depends(require_candidate), db: Session = Depends(get_db)):
    profile = get_candidate_profile(db, user)
    score = db.query(Score).filter(Score.candidate_id == profile.id).first()
    if score is None:
        score = compute_score(db, profile, record_history=True, commit=True)
    return score_to_dict(score)


@router.post("/recalculate", response_model=ScoreOut)
def recalculate_my_score(user: User = Depends(require_candidate), db: Session = Depends(get_db)):
    profile = get_candidate_profile(db, user)
    score = compute_score(db, profile, record_history=True, commit=True)
    return score_to_dict(score)


@router.get("/history", response_model=list[ScoreHistoryOut])
def my_score_history(user: User = Depends(require_candidate), db: Session = Depends(get_db)):
    profile = get_candidate_profile(db, user)
    rows = (
        db.query(ScoreHistory)
        .filter(ScoreHistory.candidate_id == profile.id)
        .order_by(ScoreHistory.computed_at.desc(), ScoreHistory.id.desc())
        .limit(60)
        .all()
    )
    return rows
