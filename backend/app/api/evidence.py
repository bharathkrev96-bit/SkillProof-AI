from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.deps import require_candidate
from app.database.session import get_db
from app.models import Evidence, EvidenceDocument, User
from app.schemas import EvidenceCreate, EvidenceDocumentOut, EvidenceOut, EvidenceUpdate, MessageOut
from app.services.common import (
    create_notification,
    evidence_to_dict,
    get_candidate_profile,
    log_audit,
    notify_admins,
)
from app.services.files import (
    EVIDENCE_EXTENSIONS,
    UploadError,
    delete_stored_file,
    safe_filename,
    save_file,
    validate_upload,
)
from app.services.scoring_service import compute_score

router = APIRouter(prefix="/api/evidence", tags=["evidence"])


def _owned_evidence(db: Session, user: User, evidence_id: int) -> Evidence:
    profile = get_candidate_profile(db, user)
    evidence = db.query(Evidence).filter(Evidence.id == evidence_id, Evidence.candidate_id == profile.id).first()
    if evidence is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Evidence record not found.")
    return evidence


def _owned_document(db: Session, user: User, document_id: int) -> tuple[EvidenceDocument, Evidence]:
    profile = get_candidate_profile(db, user)
    row = (
        db.query(EvidenceDocument, Evidence)
        .join(Evidence, Evidence.id == EvidenceDocument.evidence_id)
        .filter(EvidenceDocument.id == document_id, Evidence.candidate_id == profile.id)
        .first()
    )
    if row is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found.")
    return row[0], row[1]


def _reset_verification_if_needed(evidence: Evidence) -> bool:
    if evidence.verification_status == "ADMIN_VERIFIED":
        evidence.verification_status = "SELF_REPORTED"
        evidence.flagged = False
        evidence.flag_reason = ""
        return True
    return False


@router.get("", response_model=list[EvidenceOut])
def list_evidence(
    category: str | None = None,
    verification_status: str | None = None,
    user: User = Depends(require_candidate),
    db: Session = Depends(get_db),
):
    profile = get_candidate_profile(db, user)
    query = db.query(Evidence).filter(Evidence.candidate_id == profile.id)
    if category:
        query = query.filter(Evidence.category == category)
    if verification_status:
        query = query.filter(Evidence.verification_status == verification_status)
    rows = query.order_by(Evidence.created_at.desc()).all()
    return [evidence_to_dict(row) for row in rows]


@router.post("", response_model=EvidenceOut, status_code=status.HTTP_201_CREATED)
def create_evidence(payload: EvidenceCreate, user: User = Depends(require_candidate), db: Session = Depends(get_db)):
    profile = get_candidate_profile(db, user)
    evidence = Evidence(
        candidate_id=profile.id,
        title=payload.title,
        category=payload.category,
        description=payload.description,
        skills=payload.skills,
        date=payload.date,
        external_url=payload.external_url,
        verification_status="SELF_REPORTED",
        source="manual",
    )
    db.add(evidence)
    db.flush()
    compute_score(db, profile, record_history=True, commit=False)
    create_notification(
        db,
        user.id,
        "Evidence submitted",
        f"'{evidence.title}' was saved as Self-Reported. An administrator can review it for verification.",
        "success",
        "/candidate/evidence",
    )
    notify_admins(
        db,
        "New evidence awaiting review",
        f"A candidate submitted evidence '{evidence.title}' ({evidence.category}).",
        "evidence",
        "/admin/evidence",
    )
    log_audit(db, user, "evidence.submitted", "evidence", evidence.id, {"title": evidence.title, "category": evidence.category})
    db.commit()
    db.refresh(evidence)
    return evidence_to_dict(evidence)


@router.get("/{evidence_id}", response_model=EvidenceOut)
def get_evidence(evidence_id: int, user: User = Depends(require_candidate), db: Session = Depends(get_db)):
    return evidence_to_dict(_owned_evidence(db, user, evidence_id))


@router.put("/{evidence_id}", response_model=EvidenceOut)
def update_evidence(
    evidence_id: int, payload: EvidenceUpdate, user: User = Depends(require_candidate), db: Session = Depends(get_db)
):
    profile = get_candidate_profile(db, user)
    evidence = _owned_evidence(db, user, evidence_id)
    updates = payload.model_dump(exclude_unset=True)
    for field, value in updates.items():
        if field == "skills" and value is None:
            continue
        if field == "external_url" and value is None:
            value = ""
        if isinstance(value, str):
            value = value.strip()
        setattr(evidence, field, value)
    reset = _reset_verification_if_needed(evidence)
    db.flush()
    compute_score(db, profile, record_history=True, commit=False)
    message = "Your evidence changes were saved."
    if reset:
        message += " Because verified evidence was edited, its status returned to Self-Reported for a new review."
    create_notification(db, user.id, "Evidence updated", message, "info", "/candidate/evidence")
    log_audit(
        db, user, "evidence.edited", "evidence", evidence.id, {"fields": sorted(updates.keys()), "verification_reset": reset}
    )
    db.commit()
    db.refresh(evidence)
    return evidence_to_dict(evidence)


@router.delete("/{evidence_id}", response_model=MessageOut)
def delete_evidence(evidence_id: int, user: User = Depends(require_candidate), db: Session = Depends(get_db)):
    profile = get_candidate_profile(db, user)
    evidence = _owned_evidence(db, user, evidence_id)
    title = evidence.title
    stored_paths = [document.stored_name for document in evidence.documents]
    db.delete(evidence)
    db.flush()
    for relative in stored_paths:
        delete_stored_file(relative)
    compute_score(db, profile, record_history=True, commit=False)
    create_notification(db, user.id, "Evidence deleted", f"'{title}' and its documents were removed.", "warning", "/candidate/evidence")
    log_audit(db, user, "evidence.deleted", "evidence", evidence_id, {"title": title})
    db.commit()
    return {"message": "Evidence deleted."}


@router.post("/{evidence_id}/documents", response_model=EvidenceDocumentOut, status_code=status.HTTP_201_CREATED)
async def upload_document(
    evidence_id: int,
    file: UploadFile = File(...),
    user: User = Depends(require_candidate),
    db: Session = Depends(get_db),
):
    profile = get_candidate_profile(db, user)
    evidence = _owned_evidence(db, user, evidence_id)
    original = safe_filename(file.filename or "document")
    content = await file.read()
    try:
        ext = validate_upload(original, content, EVIDENCE_EXTENSIONS, "document")
    except UploadError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from None
    relative = save_file(content, "evidence", ext)
    document = EvidenceDocument(
        evidence_id=evidence.id,
        filename=original,
        stored_name=relative,
        content_type=file.content_type or "application/octet-stream",
        size=len(content),
    )
    db.add(document)
    reset = _reset_verification_if_needed(evidence)
    evidence.updated_at = evidence.updated_at
    db.flush()
    compute_score(db, profile, record_history=True, commit=False)
    message = f"Document '{original}' uploaded to '{evidence.title}'."
    if reset:
        message += " The evidence status returned to Self-Reported for a new review."
    create_notification(db, user.id, "Document uploaded", message, "success", "/candidate/evidence")
    log_audit(db, user, "evidence.document_uploaded", "evidence", evidence.id, {"filename": original, "size": len(content)})
    db.commit()
    db.refresh(document)
    return document


@router.get("/documents/{document_id}/download")
def download_document(document_id: int, user: User = Depends(require_candidate), db: Session = Depends(get_db)):
    document, _evidence = _owned_document(db, user, document_id)
    target = (settings.upload_path / document.stored_name).resolve()
    base = settings.upload_path.resolve()
    if base not in target.parents or not target.exists():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document file is missing from storage.")
    return FileResponse(path=str(target), filename=document.filename, media_type=document.content_type)


@router.delete("/documents/{document_id}", response_model=MessageOut)
def delete_document(document_id: int, user: User = Depends(require_candidate), db: Session = Depends(get_db)):
    profile = get_candidate_profile(db, user)
    document, evidence = _owned_document(db, user, document_id)
    filename = document.filename
    stored = document.stored_name
    evidence_id = evidence.id
    db.delete(document)
    reset = _reset_verification_if_needed(evidence)
    db.flush()
    delete_stored_file(stored)
    compute_score(db, profile, record_history=True, commit=False)
    create_notification(db, user.id, "Document removed", f"'{filename}' was removed from your evidence.", "info", "/candidate/evidence")
    log_audit(db, user, "evidence.document_deleted", "evidence", evidence_id, {"filename": filename, "verification_reset": reset})
    db.commit()
    return {"message": "Document deleted."}
