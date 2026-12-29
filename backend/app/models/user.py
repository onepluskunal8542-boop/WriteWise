"""User model and role enumeration.

Defines the four product roles. Authorisation logic that consumes these roles
lands in Phase 2 (auth) and Phase 4 (role-based access).
"""
from __future__ import annotations

import uuid
from datetime import datetime
from enum import Enum

from sqlalchemy import Boolean, DateTime, Enum as SAEnum, ForeignKey, Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, TimestampMixin, UUIDMixin


class UserRole(str, Enum):
    SUPER_ADMIN = "super_admin"
    ORG_ADMIN = "org_admin"
    MANAGER = "manager"
    EMPLOYEE = "employee"


class User(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "users"

    # Nullable for the platform SUPER_ADMIN who belongs to no single org.
    # Phase 2 registrations create individual accounts with no organisation;
    # organisation assignment arrives with onboarding in Phase 3.
    organization_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("organizations.id", ondelete="SET NULL"), nullable=True, index=True
    )
    email: Mapped[str] = mapped_column(String(320), unique=True, nullable=False, index=True)
    full_name: Mapped[str] = mapped_column(String(200), nullable=False)
    hashed_password: Mapped[str] = mapped_column(String(255), nullable=False)
    role: Mapped[UserRole] = mapped_column(
        # Explicit type name keeps PostgreSQL ENUM migrations stable.
        SAEnum(UserRole, name="userrole"),
        default=UserRole.EMPLOYEE,
        nullable=False,
    )
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    # --- Phase 2: login throttling / lockout state ---
    failed_login_attempts: Mapped[int] = mapped_column(
        Integer, default=0, server_default="0", nullable=False
    )
    locked_until: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    last_login_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )


# --- Phase 3: practical two-role mapping for the internship MVP -------------
# The enum keeps all four platform roles (no destructive changes). The MVP
# exposes two practical access levels: SUPER_ADMIN and ORG_ADMIN act as
# "Admin"; MANAGER and EMPLOYEE act as "Employee". Mapping only decides
# access — stored roles are preserved and never rewritten by it.

PRACTICAL_ADMIN_ROLES = frozenset({UserRole.SUPER_ADMIN, UserRole.ORG_ADMIN})


def is_admin_role(role: UserRole) -> bool:
    """True when the stored role grants Admin-level access in the MVP."""
    return role in PRACTICAL_ADMIN_ROLES


def practical_role(role: UserRole) -> str:
    """'admin' | 'employee' — the MVP access level for a stored enum role."""
    return "admin" if is_admin_role(role) else "employee"
