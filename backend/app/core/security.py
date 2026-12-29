"""Security primitives: password hashing, JWTs, opaque-token hashing, policy.

Phase 2 token architecture (see docs/IMPLEMENTATION_RECORD.md for the full
rationale and trade-offs):

- **Access tokens** are short-lived JWTs (15 min default), verified by signature
  and expiry, and bound to a server-side session via the `sid` claim so revoking
  the session immediately invalidates outstanding access tokens. They are kept
  in browser memory only — never in persistent storage.
- **Refresh tokens** are opaque random strings. Only their SHA-256 hash is
  stored in the database, and they travel in an HttpOnly cookie. They rotate on
  every use; presenting an already-rotated token is treated as theft and revokes
  the whole session family.
"""
from __future__ import annotations

import hashlib
import secrets
from datetime import datetime, timedelta, timezone
from typing import Any

from jose import jwt
from passlib.context import CryptContext

from app.core.config import settings

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

# bcrypt silently truncates inputs longer than 72 bytes; the password policy
# rejects longer passwords instead of accepting a silently weakened secret.
BCRYPT_MAX_PASSWORD_BYTES = 72


def verify_password(plain_password: str, hashed_password: str) -> bool:
    return pwd_context.verify(plain_password, hashed_password)


def get_password_hash(password: str) -> str:
    return pwd_context.hash(password)


_dummy_hash: str | None = None


def timing_dummy_hash() -> str:
    """A real bcrypt hash used to equalise login timing for unknown emails.

    Verifying against this when the account does not exist keeps the response
    time of "unknown email" indistinguishable from "wrong password".
    """
    global _dummy_hash
    if _dummy_hash is None:
        _dummy_hash = pwd_context.hash(secrets.token_urlsafe(32))
    return _dummy_hash


def validate_password_policy(password: str) -> list[str]:
    """Return a list of policy violations (empty list means the password is OK).

    Policy: at least PASSWORD_MIN_LENGTH characters, at most 72 bytes (bcrypt
    limit), at least one letter and at least one digit. The backend is the
    authority; the frontend mirrors these rules only for inline UX feedback.
    """
    errors: list[str] = []
    if len(password) < settings.PASSWORD_MIN_LENGTH:
        errors.append(
            f"Password must be at least {settings.PASSWORD_MIN_LENGTH} characters long."
        )
    if len(password.encode("utf-8")) > BCRYPT_MAX_PASSWORD_BYTES:
        errors.append("Password is too long.")
    if not any(c.isalpha() for c in password):
        errors.append("Password must contain at least one letter.")
    if not any(c.isdigit() for c in password):
        errors.append("Password must contain at least one digit.")
    return errors


def generate_opaque_token(nbytes: int = 48) -> str:
    """Generate a cryptographically secure opaque token (refresh/reset)."""
    return secrets.token_urlsafe(nbytes)


def hash_opaque_token(token: str) -> str:
    """SHA-256 hash of an opaque token. Only this hash is ever stored."""
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def create_access_token(
    subject: str | int,
    expires_minutes: int | None = None,
    extra_claims: dict[str, Any] | None = None,
) -> str:
    """Create a signed JWT access token.

    Phase 2 always passes `extra_claims={"type": "access", "sid": <session id>}`
    so the token is bound to its server-side session and cannot be confused
    with any other token type.
    """
    now = datetime.now(timezone.utc)
    expire = now + timedelta(minutes=expires_minutes or settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode: dict[str, Any] = {
        "sub": str(subject),
        "iat": now,
        "exp": expire,
        **(extra_claims or {}),
    }
    return jwt.encode(to_encode, settings.SECRET_KEY, algorithm=settings.JWT_ALGORITHM)


def decode_access_token(token: str) -> dict[str, Any]:
    """Decode and verify a JWT. Raises `jose.JWTError` on invalid/expired tokens."""
    return jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.JWT_ALGORITHM])
