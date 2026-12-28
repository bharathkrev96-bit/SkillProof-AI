import secrets

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.deps import get_current_user
from app.core.security import create_access_token, hash_password, verify_password
from app.database.session import get_db
from app.models import CandidateProfile, RecruiterProfile, User
from app.schemas import LoginRequest, MessageOut, RegisterRequest, TokenResponse, UserOut
from app.services.common import create_notification, log_audit, user_to_dict

router = APIRouter(prefix="/api/auth", tags=["auth"])


@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest, db: Session = Depends(get_db)):
    email = payload.email.strip().lower()
    if db.query(User).filter(User.email == email).first():
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="An account with this email already exists.")

    user = User(email=email, password_hash=hash_password(payload.password), role=payload.role, is_active=True)
    db.add(user)
    db.flush()

    if payload.role == "candidate":
        profile = CandidateProfile(
            user_id=user.id,
            public_id="SP-" + secrets.token_hex(4).upper(),
            full_name=payload.full_name,
            phone=payload.phone,
        )
        db.add(profile)
        db.flush()
        create_notification(
            db,
            user.id,
            "Welcome to SkillProof AI",
            "Complete your profile, add evidence and analyse a GitHub repository to build your Proof-of-Work score.",
            "success",
            "/candidate/profile",
        )
    else:
        profile = RecruiterProfile(
            user_id=user.id,
            full_name=payload.full_name,
            company=payload.company,
            designation=payload.designation,
            phone=payload.phone,
        )
        db.add(profile)
        db.flush()
        create_notification(
            db,
            user.id,
            "Welcome to SkillProof AI",
            "Create a job and browse the blind candidate pool. Request an identity reveal only when it is justified.",
            "success",
            "/recruiter/jobs",
        )

    log_audit(db, user, "user.registered", "user", user.id, {"role": user.role})
    db.commit()
    db.refresh(user)
    token = create_access_token(user.id, user.role)
    return {"access_token": token, "token_type": "bearer", "user": user_to_dict(user)}


@router.post("/login", response_model=TokenResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    email = payload.email.strip().lower()
    user = db.query(User).filter(User.email == email).first()
    if user is None or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password.")
    if not user.is_active:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="This account has been deactivated.")
    token = create_access_token(user.id, user.role)
    return {"access_token": token, "token_type": "bearer", "user": user_to_dict(user)}


@router.get("/me", response_model=UserOut)
def me(user: User = Depends(get_current_user)):
    return user_to_dict(user)


@router.post("/logout", response_model=MessageOut)
def logout(_user: User = Depends(get_current_user)):
    # JWTs are stateless. The client deletes its token.
    return {"message": "Logged out. Remove the token from the client."}
