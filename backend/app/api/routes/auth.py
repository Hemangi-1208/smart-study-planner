from datetime import UTC, datetime, timedelta
from email.message import EmailMessage
import hashlib
import secrets
import smtplib
from urllib.parse import urlencode

from fastapi import APIRouter, HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from app.api.deps import CurrentUser, DbSession
from app.core.security import create_access_token, hash_password, verify_password
from app.config import get_settings
from app.models import PasswordResetToken
from app.models import User
from app.schemas.auth import (
    DeleteAccountRequest, ForgotPasswordRequest, LoginRequest, RegisterRequest, ResetPasswordRequest, TokenResponse, UpdateAccountRequest, UserOut,
)

router = APIRouter(prefix="/auth", tags=["auth"])


def _send_password_reset_email(to_email: str, reset_link: str) -> None:
    settings = get_settings()
    if not all([settings.smtp_host, settings.smtp_username, settings.smtp_password, settings.smtp_from_email]):
        raise HTTPException(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            "Password reset email is not configured. Please configure SMTP settings in backend/.env.",
        )
    message = EmailMessage()
    message["Subject"] = "Reset your Smart Study Planner password"
    message["From"] = settings.smtp_from_email
    message["To"] = to_email
    message.set_content(
        "We received a request to reset your Smart Study Planner password.\n\n"
        f"Open this link within 30 minutes to choose a new password:\n{reset_link}\n\n"
        "If you did not request this, you can ignore this email."
    )
    try:
        with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=20) as server:
            if settings.smtp_use_tls:
                server.starttls()
            server.login(settings.smtp_username, settings.smtp_password)
            server.send_message(message)
    except (OSError, smtplib.SMTPException) as exc:
        raise HTTPException(status.HTTP_502_BAD_GATEWAY, "Could not send the password reset email. Check SMTP settings.") from exc


@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
def register(data: RegisterRequest, db: DbSession) -> TokenResponse:
    email = data.email.lower()
    if db.scalar(select(User).where(User.email == email)):
        raise HTTPException(status.HTTP_409_CONFLICT, "An account with this email already exists")

    user = User(full_name=data.full_name, email=email, hashed_password=hash_password(data.password))
    db.add(user)
    try:
        db.commit()
    except IntegrityError:  # two requests racing on the same email
        db.rollback()
        raise HTTPException(status.HTTP_409_CONFLICT, "An account with this email already exists")
    db.refresh(user)

    return TokenResponse(access_token=create_access_token(user.id), user=UserOut.model_validate(user))


@router.post("/login", response_model=TokenResponse)
def login(data: LoginRequest, db: DbSession) -> TokenResponse:
    user = db.scalar(select(User).where(User.email == data.email.lower()))
    if user is None or not verify_password(data.password, user.hashed_password):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid email or password")

    return TokenResponse(access_token=create_access_token(user.id), user=UserOut.model_validate(user))


@router.post("/forgot-password")
def forgot_password(data: ForgotPasswordRequest, db: DbSession) -> dict[str, str]:
    email = data.email.lower()
    user = db.scalar(select(User).where(User.email == email))
    # Return the same response for unknown accounts to avoid disclosing registered emails.
    if user is None:
        return {"message": "If an account exists for that email, a password reset link will be sent."}

    raw_token = secrets.token_urlsafe(32)
    token_hash = hashlib.sha256(raw_token.encode()).hexdigest()
    db.query(PasswordResetToken).filter(PasswordResetToken.user_id == user.id).delete()
    db.add(PasswordResetToken(
        user_id=user.id, token_hash=token_hash,
        expires_at=datetime.now(UTC) + timedelta(minutes=30),
    ))
    db.commit()
    settings = get_settings()
    reset_link = f"{settings.frontend_reset_url}?{urlencode({'token': raw_token})}"
    _send_password_reset_email(user.email, reset_link)
    return {"message": "If an account exists for that email, a password reset link will be sent."}


@router.post("/reset-password")
def reset_password(data: ResetPasswordRequest, db: DbSession) -> dict[str, str]:
    token_hash = hashlib.sha256(data.token.encode()).hexdigest()
    reset_record = db.scalar(select(PasswordResetToken).where(PasswordResetToken.token_hash == token_hash))
    if reset_record is None or reset_record.expires_at <= datetime.now(UTC):
        if reset_record is not None:
            db.delete(reset_record)
            db.commit()
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "This password reset link is invalid or has expired. Please request a new one.")
    user = db.get(User, reset_record.user_id)
    if user is None:
        db.delete(reset_record)
        db.commit()
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "This password reset link is invalid or has expired. Please request a new one.")
    user.hashed_password = hash_password(data.new_password)
    db.delete(reset_record)
    db.commit()
    return {"message": "Your password has been reset. You can now sign in with your new password."}


@router.get("/me", response_model=UserOut)
def me(user: CurrentUser) -> User:
    return user


@router.patch("/me", response_model=UserOut)
def update_account(data: UpdateAccountRequest, db: DbSession, user: CurrentUser) -> User:
    """Update the logged-in user's name, email and/or password."""
    email = data.email.lower() if data.email else None
    changing_login = (email is not None and email != user.email) or data.new_password is not None
    if changing_login and (
        not data.current_password or not verify_password(data.current_password, user.hashed_password)
    ):
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Current password is incorrect")

    if email is not None and email != user.email:
        if db.scalar(select(User).where(User.email == email)):
            raise HTTPException(status.HTTP_409_CONFLICT, "An account with this email already exists")
        user.email = email
    if data.full_name is not None:
        user.full_name = data.full_name
    if data.new_password is not None:
        user.hashed_password = hash_password(data.new_password)

    try:
        db.commit()
    except IntegrityError:  # email taken by a request racing this one
        db.rollback()
        raise HTTPException(status.HTTP_409_CONFLICT, "An account with this email already exists")
    db.refresh(user)
    return user


@router.delete("/me", status_code=status.HTTP_204_NO_CONTENT)
def delete_account(data: DeleteAccountRequest, db: DbSession, user: CurrentUser) -> None:
    """Permanently delete the logged-in user's account and all their data.

    The password is asked again so a stolen or forgotten-open session can't delete the account.
    Subjects, topics, tasks, sessions, commitments and notifications are removed by the
    database (ON DELETE CASCADE).
    """
    if not verify_password(data.password, user.hashed_password):
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Incorrect password")
    db.delete(user)
    db.commit()
