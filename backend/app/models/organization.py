"""Organisation model — the tenant root of the multi-tenant schema."""
from __future__ import annotations

import uuid
from typing import Any

from sqlalchemy import JSON, Boolean, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, TimestampMixin, UUIDMixin

# Phase 6 organisation preferences (stored inside the `settings` JSON).
# Tone values mirror the AI Writing Studio tones (schemas/ai.py `Tone`).
ORG_TONES = (
    "formal",
    "professional",
    "friendly",
    "concise",
    "persuasive",
    "confident",
    "academic",
    "conversational",
)
ORG_LANGUAGES = ("en", "hi", "es", "fr", "de")
DEFAULT_ORG_TONE = "professional"
DEFAULT_ORG_LANGUAGE = "en"
DEFAULT_ORG_DOCUMENT_TYPE = "general"


class Organization(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "organizations"

    name: Mapped[str] = mapped_column(String(200), nullable=False)
    # Phase 6: public-facing organisation profile details.
    description: Mapped[str] = mapped_column(
        Text, default="", server_default="", nullable=False
    )
    website_url: Mapped[str] = mapped_column(
        String(500), default="", server_default="", nullable=False
    )
    slug: Mapped[str] = mapped_column(String(100), unique=True, nullable=False, index=True)
    domain: Mapped[str | None] = mapped_column(String(255), nullable=True)
    # Subscription plan identifier (free_trial, starter, growth, enterprise).
    plan: Mapped[str] = mapped_column(String(50), default="free_trial", nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    # JSON object for organisation-level configuration (Phase 3+).
    # SQLAlchemy JSON renders as PostgreSQL JSON in production (SQLite JSON in tests).
    settings: Mapped[dict[str, Any] | None] = mapped_column(JSON, nullable=True)

    def __repr__(self) -> str:  # pragma: no cover - debug helper
        return f"<Organization {self.slug}>"
