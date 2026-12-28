from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.deps import require_candidate
from app.database.session import get_db
from app.models import User
from app.schemas import AIAnalysisOut
from app.services.ai_service import run_ai_analysis
from app.services.common import get_candidate_profile

router = APIRouter(prefix="/api/ai", tags=["ai"])


@router.get("/skills", response_model=AIAnalysisOut)
def ai_skill_analysis(user: User = Depends(require_candidate), db: Session = Depends(get_db)):
    profile = get_candidate_profile(db, user)
    return run_ai_analysis(db, profile, commit=True)


@router.get("/analysis", response_model=AIAnalysisOut)
def ai_analysis(user: User = Depends(require_candidate), db: Session = Depends(get_db)):
    profile = get_candidate_profile(db, user)
    return run_ai_analysis(db, profile, commit=True)


@router.post("/analyze", response_model=AIAnalysisOut)
def run_analysis(user: User = Depends(require_candidate), db: Session = Depends(get_db)):
    profile = get_candidate_profile(db, user)
    return run_ai_analysis(db, profile, commit=True)
