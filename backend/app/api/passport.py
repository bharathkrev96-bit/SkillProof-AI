import secrets

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.deps import require_candidate
from app.database.session import get_db
from app.models import CandidateProfile, SkillPassport, User
from app.schemas import PassportOut, PassportSharingUpdate
from app.services.common import create_notification, get_candidate_profile, log_audit, utcnow
from app.services.passport_service import (
    PASSPORT_DISCLAIMER,
    build_passport_snapshot,
    ensure_passport,
    generate_passport_pdf,
    refresh_passport,
)

router = APIRouter(prefix="/api/passport", tags=["passport"])


def _public_url(profile: CandidateProfile) -> str | None:
    if profile.public_sharing and profile.share_token:
        return f"{settings.frontend_url.rstrip('/')}/passport/{profile.share_token}"
    return None


def _finalize_snapshot(profile: CandidateProfile, passport: SkillPassport, snapshot: dict) -> dict:
    snapshot["passport_number"] = passport.passport_number
    snapshot["issued_at"] = passport.issued_at.isoformat() if passport.issued_at else None
    snapshot["public_sharing"] = bool(profile.public_sharing)
    snapshot["public_url"] = _public_url(profile)
    snapshot["disclaimer"] = PASSPORT_DISCLAIMER
    return snapshot


def _passport_payload(profile: CandidateProfile, passport: SkillPassport | None, snapshot: dict) -> dict:
    return {
        "passport_number": passport.passport_number if passport else None,
        "issued_at": passport.issued_at if passport else None,
        "updated_at": passport.updated_at if passport else None,
        "has_pdf": bool(passport and passport.pdf_path and (settings.upload_path / passport.pdf_path).exists()),
        "public_sharing": bool(profile.public_sharing),
        "share_token": profile.share_token if profile.public_sharing else None,
        "public_url": _public_url(profile),
        "snapshot": snapshot,
        "disclaimer": PASSPORT_DISCLAIMER,
    }


@router.get("/me", response_model=PassportOut)
def preview_passport(user: User = Depends(require_candidate), db: Session = Depends(get_db)):
    profile = get_candidate_profile(db, user)
    passport = db.query(SkillPassport).filter(SkillPassport.candidate_id == profile.id).first()
    snapshot = build_passport_snapshot(db, profile)
    if passport is not None:
        snapshot = _finalize_snapshot(profile, passport, snapshot)
    else:
        snapshot["passport_number"] = None
        snapshot["issued_at"] = None
        snapshot["public_sharing"] = bool(profile.public_sharing)
        snapshot["public_url"] = _public_url(profile)
        snapshot["disclaimer"] = PASSPORT_DISCLAIMER
    db.commit()
    return _passport_payload(profile, passport, snapshot)


def _build_and_store_pdf(db: Session, profile: CandidateProfile, passport: SkillPassport) -> SkillPassport:
    refresh_passport(db, profile, create=True)
    snapshot = _finalize_snapshot(profile, passport, passport.snapshot)
    passport.snapshot = snapshot
    relative = generate_passport_pdf(snapshot, profile.id)
    passport.pdf_path = relative
    passport.updated_at = utcnow()
    db.flush()
    return passport


@router.post("/generate", response_model=PassportOut)
def generate_passport(user: User = Depends(require_candidate), db: Session = Depends(get_db)):
    profile = get_candidate_profile(db, user)
    passport = ensure_passport(db, profile)
    if not profile.share_token:
        profile.share_token = secrets.token_urlsafe(24)
    passport = _build_and_store_pdf(db, profile, passport)
    create_notification(
        db,
        user.id,
        "Skill Passport generated",
        "Your Skill Passport PDF is ready. Public sharing stays off until you enable it.",
        "success",
        "/candidate/passport",
    )
    log_audit(db, user, "passport.generated", "skill_passport", passport.id, {"passport_number": passport.passport_number})
    db.commit()
    db.refresh(passport)
    db.refresh(profile)
    return _passport_payload(profile, passport, passport.snapshot)


@router.get("/pdf")
def download_passport_pdf(user: User = Depends(require_candidate), db: Session = Depends(get_db)):
    profile = get_candidate_profile(db, user)
    passport = db.query(SkillPassport).filter(SkillPassport.candidate_id == profile.id).first()
    if passport is None or not passport.pdf_path:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No passport PDF exists yet. Generate the passport first.",
        )
    target = (settings.upload_path / passport.pdf_path).resolve()
    base = settings.upload_path.resolve()
    if base not in target.parents or not target.exists():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Passport PDF file is missing. Generate it again.")
    return FileResponse(
        path=str(target),
        media_type="application/pdf",
        filename=f"SkillProof-Passport-{profile.public_id}.pdf",
    )


@router.put("/sharing", response_model=PassportOut)
def update_sharing(
    payload: PassportSharingUpdate, user: User = Depends(require_candidate), db: Session = Depends(get_db)
):
    profile = get_candidate_profile(db, user)
    passport = ensure_passport(db, profile)
    if payload.public_sharing and not profile.share_token:
        profile.share_token = secrets.token_urlsafe(24)
    profile.public_sharing = payload.public_sharing
    db.flush()
    if passport.pdf_path:
        passport = _build_and_store_pdf(db, profile, passport)
    else:
        refresh_passport(db, profile, create=True)
        passport.snapshot = _finalize_snapshot(profile, passport, passport.snapshot)
    message = (
        "Public sharing is now enabled. Anyone with your private passport link can view your verified details and evidence."
        if payload.public_sharing
        else "Public sharing is now disabled. The previous public link no longer shows your passport."
    )
    create_notification(db, user.id, "Passport sharing updated", message, "info", "/candidate/passport")
    log_audit(db, user, "passport.sharing_updated", "candidate_profile", profile.id, {"public_sharing": payload.public_sharing})
    db.commit()
    db.refresh(passport)
    db.refresh(profile)
    return _passport_payload(profile, passport, passport.snapshot)


@router.get("/public/{share_token}", response_model=PassportOut)
def public_passport(share_token: str, db: Session = Depends(get_db)):
    profile = db.query(CandidateProfile).filter(CandidateProfile.share_token == share_token).first()
    if profile is None or not profile.public_sharing:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="This Skill Passport is not available. Public sharing may be disabled.",
        )
    passport = db.query(SkillPassport).filter(SkillPassport.candidate_id == profile.id).first()
    if passport is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="This Skill Passport has not been generated.")
    snapshot = passport.snapshot or {}
    return {
        "passport_number": passport.passport_number,
        "issued_at": passport.issued_at,
        "updated_at": passport.updated_at,
        "has_pdf": bool(passport.pdf_path and (settings.upload_path / passport.pdf_path).exists()),
        "public_sharing": True,
        "share_token": None,
        "public_url": _public_url(profile),
        "snapshot": snapshot,
        "disclaimer": PASSPORT_DISCLAIMER,
    }
