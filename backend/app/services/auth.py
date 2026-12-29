"""Authentication service (Phase 2).

Owns all authentication business logic and transaction boundaries (each public
method commits its changes; security-state changes are committed before raising
so lockout counters / reuse revocations persist despite the error response).

Session model:
- Login/registration creates an `AuthSession` (absolute expiry
  `SESSION_ABSOLUTE_EXPIRE_DAYS`) plus the first rotating refresh token.
- Access JWTs carry the session id (`sid`); `api.deps.get_current_user`
  verifies the session is still active, so revocation is immediate.
- Refresh tokens rotate on every use. Presenting an already-rotated token is
  treated as credential theft: the entire session family is revoked.
- Password reset revokes every session for the user.
"""
from __future__ import annotations

import uuid
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.security import (
    create_access_token,
    generate_opaque_token,
    get_password_hash,
    hash_opaque_token,
    timing_dummy_hash,
    verify_password,
)
from app.models.session import AuthSession, PasswordResetToken, RefreshToken
from app.models.user import User, UserRole
from app.services.email import get_email_service


def _now() -> datetime:
    return datetime.now(timezone.utc)


def is_expired(value: datetime) -> bool:
    """True when `value` is in the past (naive datetimes treated as UTC)."""
    if value.tzinfo is None:
        value = value.replace(tzinfo=timezone.utc)
    return value <= _now()


class AuthError(Exception):
    status_code: int = 401
    detail: str = "Authentication failed."

    def __init__(self, detail: str | None = None) -> None:
        if detail is not None:
            self.detail = detail
        super().__init__(self.detail)


class DuplicateEmailError(AuthError):
    status_code = 409
    detail = "An account with this email already exists."


class InvalidCredentialsError(AuthError):
    status_code = 401
    detail = "Invalid email or password."


class InvalidTokenError(AuthError):
    status_code = 401
    detail = "Your session is invalid or has expired. Please sign in again."


class InvalidResetTokenError(AuthError):
    status_code = 400
    detail = "This password reset link is invalid or has expired."


@dataclass
class AuthResult:
    user: User
    access_token: str
    refresh_token: str  # raw opaque token — only ever sent to the client cookie
    session: AuthSession
    refresh_expires_at: datetime


class AuthService:
    def __init__(self, db: AsyncSession) -> None:
        self.db = db

    # ------------------------------------------------------------------ util
    @staticmethod
    def _normalize_email(email: str) -> str:
        return email.strip().lower()

    def _issue_access_token(self, user: User, session: AuthSession) -> str:
        return create_access_token(
            subject=str(user.id),
            extra_claims={"type": "access", "sid": str(session.id)},
        )

    async def get_user_by_email(self, email: str) -> User | None:
        normalized = self._normalize_email(email)
        result = await self.db.execute(
            select(User).where(User.email == normalized)
        )
        return result.scalars().first()

    async def _create_session(
        self, user: User, *, remember_me: bool, ip_address: str | None, user_agent: str | None
    ) -> AuthResult:
        now = _now()
        session = AuthSession(
            user_id=user.id,
            ip_address=(ip_address or "")[:64] or None,
            user_agent=(user_agent or "")[:512] or None,
            remember_me=remember_me,
            expires_at=now + timedelta(days=settings.SESSION_ABSOLUTE_EXPIRE_DAYS),
        )
        self.db.add(session)
        await self.db.flush()

        refresh_raw = generate_opaque_token()
        refresh_expires_at = min(
            now + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS),
            session.expires_at,
        )
        self.db.add(
            RefreshToken(
                session_id=session.id,
                token_hash=hash_opaque_token(refresh_raw),
                expires_at=refresh_expires_at,
                ip_address=(ip_address or "")[:64] or None,
            )
        )
        await self.db.flush()
        return AuthResult(
            user=user,
            access_token=self._issue_access_token(user, session),
            refresh_token=refresh_raw,
            session=session,
            refresh_expires_at=refresh_expires_at,
        )

    async def _revoke_session(self, session: AuthSession, reason: str) -> None:
        """Revoke a session and all its refresh tokens (caller commits)."""
        if session.revoked_at is None:
            session.revoked_at = _now()
            session.revoked_reason = reason
        result = await self.db.execute(
            select(RefreshToken).where(
                RefreshToken.session_id == session.id,
                RefreshToken.revoked_at.is_(None),
            )
        )
        for token in result.scalars().all():
            token.revoked_at = _now()

    async def revoke_all_user_sessions(self, user_id: uuid.UUID, reason: str) -> None:
        result = await self.db.execute(
            select(AuthSession).where(
                AuthSession.user_id == user_id,
                AuthSession.revoked_at.is_(None),
            )
        )
        for session in result.scalars().all():
            await self._revoke_session(session, reason)

    # ------------------------------------------------------------ public API
    async def register(
        self,
        *,
        full_name: str,
        email: str,
        password: str,
        ip_address: str | None,
        user_agent: str | None,
    ) -> AuthResult:
        """Create an individual account (EMPLOYEE, no organisation) + session."""
        normalized = self._normalize_email(email)
        existing = await self.get_user_by_email(normalized)
        if existing is not None:
            raise DuplicateEmailError()

        user = User(
            email=normalized,
            full_name=full_name.strip(),
            hashed_password=get_password_hash(password),
            role=UserRole.EMPLOYEE,
            organization_id=None,
            is_active=True,
        )
        self.db.add(user)
        try:
            await self.db.flush()
        except IntegrityError:
            await self.db.rollback()
            raise DuplicateEmailError() from None

        result = await self._create_session(
            user, remember_me=False, ip_address=ip_address, user_agent=user_agent
        )
        await self.db.commit()
        return result

    async def login(
        self,
        *,
        email: str,
        password: str,
        remember_me: bool,
        ip_address: str | None,
        user_agent: str | None,
    ) -> AuthResult:
        """Authenticate against DB records with lockout + timing equalisation.

        Unknown email, wrong password, inactive account and locked account all
        produce the identical generic error so account existence and status are
        not revealed.
        """
        user = await self.get_user_by_email(email)
        now = _now()

        # Always run a bcrypt verify (dummy hash for unknown emails) so timing
        # does not reveal whether the account exists.
        password_ok = verify_password(
            password, user.hashed_password if user else timing_dummy_hash()
        )
        locked = bool(
            user and user.locked_until is not None and not is_expired(user.locked_until)
        )

        if not password_ok:
            if user is not None and user.is_active:
                user.failed_login_attempts = (user.failed_login_attempts or 0) + 1
                if user.failed_login_attempts >= settings.LOGIN_LOCKOUT_THRESHOLD:
                    user.locked_until = now + timedelta(
                        minutes=settings.LOGIN_LOCKOUT_MINUTES
                    )
                    user.failed_login_attempts = 0
                await self.db.commit()
            raise InvalidCredentialsError()

        if locked or user is None or not user.is_active:
            raise InvalidCredentialsError()

        user.failed_login_attempts = 0
        user.locked_until = None
        user.last_login_at = now
        result = await self._create_session(
            user, remember_me=remember_me, ip_address=ip_address, user_agent=user_agent
        )
        await self.db.commit()
        return result

    async def refresh(
        self, *, refresh_token_raw: str, ip_address: str | None
    ) -> AuthResult:
        """Rotate a refresh token. Reuse of a rotated token revokes the family."""
        token_hash = hash_opaque_token(refresh_token_raw)
        result = await self.db.execute(
            select(RefreshToken).where(RefreshToken.token_hash == token_hash)
        )
        token = result.scalars().first()
        if token is None:
            raise InvalidTokenError()

        session = await self.db.get(AuthSession, token.session_id)
        if session is None:
            raise InvalidTokenError()
        user = await self.db.get(User, session.user_id)
        now = _now()

        if token.revoked_at is not None:
            if token.replaced_by_id is not None:
                # Rotated token presented again -> treat as theft, revoke all.
                await self._revoke_session(session, "refresh_token_reuse")
                await self.db.commit()
            raise InvalidTokenError()

        if (
            is_expired(token.expires_at)
            or session.revoked_at is not None
            or is_expired(session.expires_at)
        ):
            if session.revoked_at is None:
                await self._revoke_session(session, "expired")
                await self.db.commit()
            raise InvalidTokenError()

        if user is None or not user.is_active:
            await self._revoke_session(session, "account_inactive")
            await self.db.commit()
            raise InvalidTokenError()

        new_raw = generate_opaque_token()
        # Normalise to aware UTC before comparing (SQLite returns naive values).
        session_expiry = session.expires_at
        if session_expiry.tzinfo is None:
            session_expiry = session_expiry.replace(tzinfo=timezone.utc)
        refresh_expires_at = min(
            now + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS),
            session_expiry,
        )
        new_token = RefreshToken(
            session_id=session.id,
            token_hash=hash_opaque_token(new_raw),
            expires_at=refresh_expires_at,
            ip_address=(ip_address or "")[:64] or None,
        )
        self.db.add(new_token)
        await self.db.flush()

        token.revoked_at = now
        token.replaced_by_id = new_token.id
        await self.db.commit()
        return AuthResult(
            user=user,
            access_token=self._issue_access_token(user, session),
            refresh_token=new_raw,
            session=session,
            refresh_expires_at=refresh_expires_at,
        )

    async def logout(self, *, refresh_token_raw: str | None) -> None:
        """Revoke the session behind the presented refresh token. Idempotent."""
        if not refresh_token_raw:
            return
        result = await self.db.execute(
            select(RefreshToken).where(
                RefreshToken.token_hash == hash_opaque_token(refresh_token_raw)
            )
        )
        token = result.scalars().first()
        if token is None:
            return
        session = await self.db.get(AuthSession, token.session_id)
        if session is not None:
            await self._revoke_session(session, "logout")
            await self.db.commit()

    async def request_password_reset(self, *, email: str) -> str | None:
        """Create a single-use reset token for an existing active account.

        Returns the raw token (for delivery) or None when no such account
        exists. Callers must respond identically either way (no enumeration).
        Only the token hash is stored; any previous unused tokens are burned.
        """
        user = await self.get_user_by_email(email)
        if user is None or not user.is_active:
            return None

        now = _now()
        result = await self.db.execute(
            select(PasswordResetToken).where(
                PasswordResetToken.user_id == user.id,
                PasswordResetToken.used_at.is_(None),
            )
        )
        for old in result.scalars().all():
            old.used_at = now

        raw_token = generate_opaque_token(32)
        self.db.add(
            PasswordResetToken(
                user_id=user.id,
                token_hash=hash_opaque_token(raw_token),
                expires_at=now
                + timedelta(minutes=settings.PASSWORD_RESET_TOKEN_EXPIRE_MINUTES),
            )
        )
        await self.db.commit()

        # Deliver after commit; delivery failure never invalidates the token
        # record and never changes the (generic) API response.
        reset_url = (
            f"{settings.FRONTEND_URL.rstrip('/')}/reset-password?token={raw_token}"
        )
        get_email_service().send_password_reset(
            to_email=user.email, to_name=user.full_name, reset_url=reset_url
        )
        return raw_token

    async def reset_password(self, *, token_raw: str, new_password: str) -> None:
        """Consume a reset token, set the new password, revoke all sessions."""
        result = await self.db.execute(
            select(PasswordResetToken).where(
                PasswordResetToken.token_hash == hash_opaque_token(token_raw)
            )
        )
        row = result.scalars().first()
        if row is None or not row.is_usable:
            raise InvalidResetTokenError()

        user = await self.db.get(User, row.user_id)
        if user is None:
            raise InvalidResetTokenError()

        user.hashed_password = get_password_hash(new_password)
        user.failed_login_attempts = 0
        user.locked_until = None
        row.used_at = _now()
        await self.revoke_all_user_sessions(user.id, "password_reset")
        await self.db.commit()
