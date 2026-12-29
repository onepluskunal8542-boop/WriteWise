"""Authentication routes (Phase 2) — mounted under /api/v1/auth.

Cookie contract:
- `ww_refresh_token`: HttpOnly, Path=/api/v1/auth, Secure in production,
  SameSite from settings. Session cookie unless "remember me" was chosen.
- `ww_csrf_token`: readable by JS (double-submit), Path=/ so the frontend can
  echo it as `X-CSRF-Token` on cookie-authenticated state-changing requests.

Access tokens are returned in the JSON body and kept in browser memory by the
frontend (never in persistent storage).
"""
from __future__ import annotations

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import enforce_csrf_for_cookie_auth, get_current_user
from app.core.config import settings
from app.core.database import get_db
from app.core.rate_limit import rate_limit
from app.core.security import generate_opaque_token
from app.models.user import User
from app.schemas.auth import (
    AuthResponse,
    ForgotPasswordRequest,
    ForgotPasswordResponse,
    LoginRequest,
    MessageResponse,
    RefreshResponse,
    RegisterRequest,
    ResetPasswordRequest,
    UserProfile,
)
from app.schemas.admin import UpdateProfileRequest
from app.services.auth import AuthError, AuthResult, AuthService

router = APIRouter(prefix="/auth", tags=["auth"])

_GENERIC_FORGOT_MESSAGE = (
    "If an account exists for this email address, "
    "a password reset link has been sent."
)


def _client_meta(request: Request) -> tuple[str | None, str | None]:
    ip = request.client.host if request.client else None
    user_agent = request.headers.get("User-Agent")
    return ip, user_agent


def _raise(error: AuthError) -> None:
    raise HTTPException(status_code=error.status_code, detail=error.detail)


def _set_auth_cookies(response: Response, result: AuthResult) -> None:
    now = datetime.now(timezone.utc)
    max_age: int | None = None
    if result.session.remember_me:
        max_age = max(0, int((result.refresh_expires_at - now).total_seconds()))
    response.set_cookie(
        settings.REFRESH_COOKIE_NAME,
        result.refresh_token,
        httponly=True,
        secure=settings.cookie_secure,
        samesite=settings.COOKIE_SAMESITE,
        path=f"{settings.API_V1_PREFIX}/auth",
        max_age=max_age,
    )
    response.set_cookie(
        settings.CSRF_COOKIE_NAME,
        generate_opaque_token(32),
        httponly=False,
        secure=settings.cookie_secure,
        samesite=settings.COOKIE_SAMESITE,
        path="/",
        max_age=max_age,
    )


def _clear_auth_cookies(response: Response) -> None:
    response.delete_cookie(
        settings.REFRESH_COOKIE_NAME,
        path=f"{settings.API_V1_PREFIX}/auth",
        secure=settings.cookie_secure,
        httponly=True,
        samesite=settings.COOKIE_SAMESITE,
    )
    response.delete_cookie(
        settings.CSRF_COOKIE_NAME,
        path="/",
        secure=settings.cookie_secure,
        httponly=False,
        samesite=settings.COOKIE_SAMESITE,
    )


def _auth_response(result: AuthResult) -> AuthResponse:
    return AuthResponse(
        user=UserProfile.model_validate(result.user),
        access_token=result.access_token,
        expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
    )


@router.post(
    "/register",
    status_code=201,
    response_model=AuthResponse,
    dependencies=[Depends(rate_limit("REGISTER_RATE_LIMIT_PER_MINUTE"))],
)
async def register(
    payload: RegisterRequest,
    request: Request,
    response: Response,
    db: AsyncSession = Depends(get_db),
) -> AuthResponse:
    ip, user_agent = _client_meta(request)
    try:
        result = await AuthService(db).register(
            full_name=payload.full_name,
            email=payload.email,
            password=payload.password,
            ip_address=ip,
            user_agent=user_agent,
        )
    except AuthError as exc:
        _raise(exc)
    _set_auth_cookies(response, result)
    return _auth_response(result)


@router.post(
    "/login",
    response_model=AuthResponse,
    dependencies=[Depends(rate_limit("LOGIN_RATE_LIMIT_PER_MINUTE"))],
)
async def login(
    payload: LoginRequest,
    request: Request,
    response: Response,
    db: AsyncSession = Depends(get_db),
) -> AuthResponse:
    ip, user_agent = _client_meta(request)
    try:
        result = await AuthService(db).login(
            email=payload.email,
            password=payload.password,
            remember_me=payload.remember_me,
            ip_address=ip,
            user_agent=user_agent,
        )
    except AuthError as exc:
        _raise(exc)
    _set_auth_cookies(response, result)
    return _auth_response(result)


@router.post(
    "/refresh",
    response_model=RefreshResponse,
    dependencies=[Depends(rate_limit("REFRESH_RATE_LIMIT_PER_MINUTE"))],
)
async def refresh(
    request: Request,
    response: Response,
    db: AsyncSession = Depends(get_db),
) -> RefreshResponse:
    enforce_csrf_for_cookie_auth(request)
    raw = request.cookies.get(settings.REFRESH_COOKIE_NAME)
    if not raw:
        raise HTTPException(
            status_code=401,
            detail="Your session is invalid or has expired. Please sign in again.",
        )
    ip, _ = _client_meta(request)
    try:
        result = await AuthService(db).refresh(refresh_token_raw=raw, ip_address=ip)
    except AuthError as exc:
        _raise(exc)
    _set_auth_cookies(response, result)
    return RefreshResponse(
        access_token=result.access_token,
        expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
    )


@router.post("/logout", status_code=204)
async def logout(request: Request, db: AsyncSession = Depends(get_db)) -> Response:
    # Bearer-authenticated logout is CSRF-exempt; cookie-only logout must pass
    # the double-submit check. Already-expired sessions still return 204.
    enforce_csrf_for_cookie_auth(request)
    raw = request.cookies.get(settings.REFRESH_COOKIE_NAME)
    await AuthService(db).logout(refresh_token_raw=raw)
    response = Response(status_code=204)
    _clear_auth_cookies(response)
    return response


@router.get("/me", response_model=UserProfile)
async def me(current_user: User = Depends(get_current_user)) -> User:
    return current_user


@router.patch("/me", response_model=UserProfile)
async def update_me(
    payload: UpdateProfileRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> User:
    """Update editable profile fields (display name in the Phase 3 MVP)."""
    current_user.full_name = payload.full_name.strip()
    await db.commit()
    await db.refresh(current_user)
    return current_user


@router.post(
    "/forgot-password",
    response_model=ForgotPasswordResponse,
    response_model_exclude_none=True,
    dependencies=[Depends(rate_limit("FORGOT_PASSWORD_RATE_LIMIT_PER_MINUTE"))],
)
async def forgot_password(
    payload: ForgotPasswordRequest,
    db: AsyncSession = Depends(get_db),
) -> ForgotPasswordResponse:
    raw_token = await AuthService(db).request_password_reset(email=payload.email)
    # Development-only escape hatch (documented): lets local testing complete
    # the reset flow without SMTP. Hard-gated — absent in staging/production,
    # when DEBUG is off, or when a real email backend is configured.
    dev_token: str | None = None
    if (
        raw_token
        and settings.ENVIRONMENT == "development"
        and settings.DEBUG
        and settings.EMAIL_BACKEND.lower() == "console"
    ):
        dev_token = raw_token
    return ForgotPasswordResponse(
        message=_GENERIC_FORGOT_MESSAGE, dev_reset_token=dev_token
    )


@router.post(
    "/reset-password",
    response_model=MessageResponse,
    dependencies=[Depends(rate_limit("RESET_PASSWORD_RATE_LIMIT_PER_MINUTE"))],
)
async def reset_password(
    payload: ResetPasswordRequest,
    response: Response,
    db: AsyncSession = Depends(get_db),
) -> MessageResponse:
    try:
        await AuthService(db).reset_password(
            token_raw=payload.token, new_password=payload.new_password
        )
    except AuthError as exc:
        _raise(exc)
    # All sessions were revoked server-side; also clear this browser's cookies.
    _clear_auth_cookies(response)
    return MessageResponse(
        message="Your password has been reset. Please sign in with your new password."
    )
