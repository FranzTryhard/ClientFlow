import secrets
from datetime import UTC, datetime, timedelta
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.auth import create_access_token, decode_token, hash_password, verify_password
from app.database import get_db
from app.models import Activity, User
from app.rate_limit import limiter
from app.schemas import LoginRequest, TokenResponse, UserCreate, UserRead

router = APIRouter(prefix="/api/v1/auth", tags=["auth"])

DbSession = Annotated[Session, Depends(get_db)]


def _log_auth_event(
    db: Session,
    event: str,
    user_id: int | None = None,
    detail: str | None = None,
) -> None:
    try:
        db.add(Activity(entity_type="user", entity_id=user_id or 0, action=event, details=detail))
        db.commit()
    except Exception:
        db.rollback()


class ForgotPasswordRequest(BaseModel):
    email: str


class ResetPasswordRequest(BaseModel):
    token: str
    new_password: str
bearer = HTTPBearer(auto_error=False)


def get_current_user(
    db: DbSession,
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)] = None,
) -> User:
    if credentials is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Not authenticated")
    subject = decode_token(credentials.credentials)
    if subject is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token")
    user = db.scalar(select(User).where(User.id == int(subject)))
    if user is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found")
    return user


CurrentUser = Annotated[User, Depends(get_current_user)]


@limiter.limit("5/minute")
@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
def register(request: Request, payload: UserCreate, db: DbSession) -> TokenResponse:
    from app.models import User as _User

    existing_count = db.scalar(select(func.count()).select_from(_User)) or 0
    # first user becomes admin
    role = "admin" if existing_count == 0 else payload.role
    if existing_count > 0:
        role = "member"
    existing = db.scalar(select(User).where(User.email == payload.email))
    if existing is not None:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Email already registered")
    user = User(
        email=payload.email,
        password_hash=hash_password(payload.password),
        name=payload.name,
        role=role,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    vtoken = secrets.token_urlsafe(32)
    user.verification_token = vtoken
    user.verification_expires = datetime.now(UTC) + timedelta(hours=24)
    db.commit()
    _log_auth_event(db, "register", user.id, user.email)
    token = create_access_token(str(user.id))
    return TokenResponse(access_token=token, user=UserRead.model_validate(user))


@limiter.limit("10/minute")
@router.post("/login", response_model=TokenResponse)
def login(request: Request, payload: LoginRequest, db: DbSession) -> TokenResponse:
    user = db.scalar(select(User).where(User.email == payload.email))
    if user is None or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid credentials")
    _log_auth_event(db, "register", user.id, user.email)
    token = create_access_token(str(user.id))
    return TokenResponse(access_token=token, user=UserRead.model_validate(user))


@router.get("/me", response_model=UserRead)
def me(current_user: CurrentUser) -> UserRead:
    return UserRead.model_validate(current_user)


@limiter.limit("5/minute")
@router.post("/forgot-password")
def forgot_password(request: Request, payload: ForgotPasswordRequest, db: DbSession) -> dict:
    user = db.scalar(select(User).where(User.email == payload.email.strip().lower()))
    if user is None:
        return {"status": "ok", "message": "If the email exists, a reset token has been generated."}
    token = secrets.token_urlsafe(32)
    user.reset_token = token
    user.reset_token_expires = datetime.now(UTC) + timedelta(hours=1)
    db.commit()
    _log_auth_event(db, "password_reset_requested", user.id, user.email)
    return {"status": "ok", "reset_token": token}


@router.post("/reset-password")
def reset_password(payload: ResetPasswordRequest, db: DbSession) -> dict:
    user = db.scalar(select(User).where(User.reset_token == payload.token))
    now = datetime.now(UTC)
    expires = user.reset_token_expires if user is not None else None
    if expires is not None and expires.tzinfo is None:
        expires = expires.replace(tzinfo=UTC)
    if user is None or expires is None or expires < now:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or expired token",
        )
    if len(payload.new_password) < 8:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Password must be at least 8 characters",
        )
    user.password_hash = hash_password(payload.new_password)
    user.reset_token = None
    user.reset_token_expires = None
    db.commit()
    _log_auth_event(db, "password_reset_completed", user.id, user.email)
    return {"status": "ok", "message": "Password reset successfully."}


@router.get("/verify-email")
def verify_email(token: str, db: DbSession) -> dict:
    user = db.scalar(select(User).where(User.verification_token == token))
    now = datetime.now(UTC)
    expires = user.verification_expires if user is not None else None
    if expires is not None and expires.tzinfo is None:
        expires = expires.replace(tzinfo=UTC)
    if user is None or expires is None or expires < now:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or expired token",
        )
    user.is_verified = True
    user.verification_token = None
    user.verification_expires = None
    db.commit()
    return {"status": "ok", "message": "Email verified."}


@router.post("/resend-verification")
def resend_verification(payload: ForgotPasswordRequest, db: DbSession) -> dict:
    user = db.scalar(select(User).where(User.email == payload.email.strip().lower()))
    if user is None or user.is_verified:
        return {"status": "ok", "message": "If applicable, a verification email has been sent."}
    vtoken = secrets.token_urlsafe(32)
    user.verification_token = vtoken
    user.verification_expires = datetime.now(UTC) + timedelta(hours=24)
    db.commit()
    return {"status": "ok", "verification_token": vtoken}
