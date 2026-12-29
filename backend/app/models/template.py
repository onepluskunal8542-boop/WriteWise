"""Personal template model (Phase 5).

Only user-created templates live in the database. The predefined system
templates are served from code (`app/services/templates_data.py`) with
synthetic `sys-…` ids, which keeps them immutable by construction — no
write endpoint accepts them. `is_system` is retained for schema parity
with the Phase 5 brief and is always False for database rows.
"""
from __future__ import annotations

import uuid

from sqlalchemy import JSON, Boolean, CheckConstraint, ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, TimestampMixin, UUIDMixin

TEMPLATE_CATEGORIES = (
    "professional_emails",
    "business_reports",
    "academic_writing",
    "job_applications",
    "proposals",
    "general_communication",
)

CATEGORY_LABELS = {
    "professional_emails": "Professional Emails",
    "business_reports": "Business Reports",
    "academic_writing": "Academic Writing",
    "job_applications": "Job Applications",
    "proposals": "Proposals",
    "general_communication": "General Communication",
}


class Template(UUIDMixin, TimestampMixin, Base):
    __tablename__ = "templates"
    __table_args__ = (
        CheckConstraint(
            "category IN ('professional_emails','business_reports',"
            "'academic_writing','job_applications','proposals',"
            "'general_communication')",
            name="ck_templates_category",
        ),
    )

    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[str] = mapped_column(
        String(500), nullable=False, default="", server_default=""
    )
    category: Mapped[str] = mapped_column(String(40), nullable=False)
    content: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    is_system: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False, server_default="false"
    )
