"""Reusable authentication dependencies (Phase 2).

- `get_current_user` — validates the Bearer access JWT (signature, expiry,
  token type), loads the user, and verifies the bound server-side session is
  still active. This is the backend authority future phases (role checks,
  dashboards, APIs) build on; the frontend never asserts identity by itself.
- CSRF helpers for cookie-authenticated endpoints (refresh/logout). Bearer
  requests are not ambient credentials and are exempt; cookie-only requests
  must echo the `ww_csrf_token` cookie value in the `X-CSRF-Token` header
  (double-submit pattern), on top of SameSite=Lax cookies.
"""
from __future__ import annotations

import secrets
import uuid

from fastapi import Depends, HTTPException, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jose import JWTError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.database import get_db
from app.core.security import decode_access_token
from app.models.session import AuthSession
from app.models.user import User, is_admin_role

_bearer = HTTPBearer(auto_error=False)

#: Fallback access-token header. Some preview proxies strip the standard
#: ``Authorization`` header in transit; ``X-WW-Access-Token`` carries the same
#: Bearer token so authenticated calls still work there. Same-origin
#: deployments keep using ``Authorization``.
ACCESS_TOKEN_HEADER = "X-WW-Access-Token"


async def _bearer_credentials(request: Request) -> HTTPAuthorizationCredentials | None:
    credentials = await _bearer(request)
    if credentials is not None:
        return credentials
    token = request.headers.get(ACCESS_TOKEN_HEADER)
    if token:
        return HTTPAuthorizationCredentials(scheme="Bearer", credentials=token)
    return None


def _unauthorized(detail: str = "Authentication required. Please sign in.") -> None:
    raise HTTPException(
        status_code=401,
        detail=detail,
        headers={"WWW-Authenticate": "Bearer"},
    )


async def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer_credentials),
    db: AsyncSession = Depends(get_db),
) -> User:
    if credentials is None:
        _unauthorized()
    try:
        payload = decode_access_token(credentials.credentials)
    except JWTError:
        _unauthorized()
    if payload.get("type") != "access":
        _unauthorized()
    try:
        user_id = uuid.UUID(str(payload.get("sub")))
        session_id = uuid.UUID(str(payload.get("sid")))
    except (TypeError, ValueError):
        _unauthorized("Invalid session. Please sign in again.")

    user = await db.get(User, user_id)
    if user is None or not user.is_active:
        _unauthorized()

    session = await db.get(AuthSession, session_id)
    if session is None or session.user_id != user.id or not session.is_active:
        _unauthorized("Your session has expired. Please sign in again.")
    return user


def require_csrf(request: Request) -> None:
    """Double-submit CSRF check: header must echo the CSRF cookie value."""
    cookie_value = request.cookies.get(settings.CSRF_COOKIE_NAME)
    header_value = request.headers.get(settings.CSRF_HEADER_NAME)
    if (
        not cookie_value
        or not header_value
        or not secrets.compare_digest(cookie_value, header_value)
    ):
        raise HTTPException(status_code=403, detail="CSRF validation failed.")


def enforce_csrf_for_cookie_auth(request: Request) -> None:
    """Require CSRF when the request relies on ambient cookie authentication.

    Requests carrying an Authorization header authenticate with an explicit
    Bearer token (not ambient credentials) and are exempt. Cookie-only
    requests (e.g. refresh after a page reload) must pass the double-submit
    check. Requests with neither credential are left to fail downstream
    with 401 rather than 403.
    """
    if request.headers.get("Authorization") or request.headers.get(ACCESS_TOKEN_HEADER):
        return
    if request.cookies.get(settings.REFRESH_COOKIE_NAME) or request.cookies.get(
        settings.CSRF_COOKIE_NAME
    ):
        require_csrf(request)


async def get_admin_user(
    current_user: User = Depends(get_current_user),
) -> User:
    """Require an Admin-level practical role (Phase 3 mapping).

    SUPER_ADMIN and ORG_ADMIN pass; MANAGER/EMPLOYEE receive 403. Business
    guards (self-change, last-admin, Super Admin protection) live in
    `services.admin` as a second layer.
    """
    if not is_admin_role(current_user.role):
        raise HTTPException(
            status_code=403,
            detail="Admin access is required for this action.",
        )
    return current_user
