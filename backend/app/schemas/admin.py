"""Admin user-management and profile-update schemas (Phase 3)."""
from __future__ import annotations

import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field, field_validator

from app.models.user import UserRole


class UpdateProfileRequest(BaseModel):
    """Editable profile fields for PATCH /auth/me (display name only in MVP)."""

    full_name: str = Field(min_length=2, max_length=200)

    @field_validator("full_name", mode="after")
    @classmethod
    def _strip_and_check(cls, value: str) -> str:
        stripped = value.strip()
        if len(stripped) < 2:
            raise ValueError("Full name must be at least 2 characters long.")
        return stripped


class AdminUserOut(BaseModel):
    """One row of the admin user list. Never includes password material."""

    id: uuid.UUID
    full_name: str
    email: str
    role: UserRole                # stored enum role
    practical_role: str           # "admin" | "employee"
    is_admin: bool
    is_active: bool
    created_at: datetime


class RoleUpdateRequest(BaseModel):
    """Set the target's practical MVP role (maps to ORG_ADMIN / EMPLOYEE)."""

    role: Literal["admin", "employee"]


class StatusUpdateRequest(BaseModel):
    is_active: bool
