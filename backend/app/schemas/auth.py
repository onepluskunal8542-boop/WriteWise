"""Request/response schemas for authentication endpoints (Phase 2).

Strict Pydantic validation at the edge: email normalisation (trim + lowercase),
the shared password policy, confirm-password matching and terms acceptance are
all enforced here before any business logic runs. Password hashes never appear
in any response model.
"""
from __future__ import annotations

import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator, model_validator

from app.core.security import validate_password_policy
from app.models.user import UserRole


def _normalize_email(value: object) -> object:
    """Trim + lowercase so 'Jane@ACME.com' and 'jane@acme.com' are one account."""
    if isinstance(value, str):
        return value.strip().lower()
    return value


def _check_password_policy(value: str) -> str:
    errors = validate_password_policy(value)
    if errors:
        raise ValueError(" ".join(errors))
    return value


class RegisterRequest(BaseModel):
    full_name: str = Field(min_length=2, max_length=200)
    email: EmailStr
    password: str = Field(min_length=1, max_length=256)
    confirm_password: str = Field(min_length=1, max_length=256)
    accept_terms: bool

    _normalize = field_validator("email", mode="before")(_normalize_email)

    @field_validator("password", mode="after")
    @classmethod
    def _password_policy(cls, value: str) -> str:
        return _check_password_policy(value)

    @model_validator(mode="after")
    def _confirm_and_terms(self) -> "RegisterRequest":
        if self.password != self.confirm_password:
            raise ValueError("Passwords do not match.")
        if self.accept_terms is not True:
            raise ValueError("You must accept the terms and conditions.")
        return self


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=256)
    remember_me: bool = False

    _normalize = field_validator("email", mode="before")(_normalize_email)


class ForgotPasswordRequest(BaseModel):
    email: EmailStr

    _normalize = field_validator("email", mode="before")(_normalize_email)


class ResetPasswordRequest(BaseModel):
    token: str = Field(min_length=1, max_length=512)
    new_password: str = Field(min_length=1, max_length=256)
    confirm_password: str = Field(min_length=1, max_length=256)

    @field_validator("new_password", mode="after")
    @classmethod
    def _password_policy(cls, value: str) -> str:
        return _check_password_policy(value)

    @model_validator(mode="after")
    def _confirm_matches(self) -> "ResetPasswordRequest":
        if self.new_password != self.confirm_password:
            raise ValueError("Passwords do not match.")
        return self


class UserProfile(BaseModel):
    """Public profile returned by auth endpoints. Never includes secrets."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    email: str
    full_name: str
    role: UserRole
    organization_id: uuid.UUID | None
    is_active: bool
    created_at: datetime


class AuthResponse(BaseModel):
    user: UserProfile
    access_token: str
    token_type: str = "bearer"
    expires_in: int  # seconds until the access token expires


class RefreshResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int


class MessageResponse(BaseModel):
    message: str


class ForgotPasswordResponse(MessageResponse):
    # Development-only: populated solely when ENVIRONMENT=development,
    # DEBUG=true and EMAIL_BACKEND=console (see routes/auth.py). Always None
    # (and excluded from output) in staging/production.
    dev_reset_token: str | None = None
