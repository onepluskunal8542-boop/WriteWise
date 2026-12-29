"""Document model (Phase 5).

Content is stored as structured JSON produced by the TipTap editor
(`content` JSONB on PostgreSQL). `word_count` and `preview` are derived
server-side from the JSON on every save so listing/searching never needs
to ship full document bodies. `version` is an optimistic-concurrency
counter: autosave sends the version it last saw and the server rejects
stale writes with 409 instead of overwriting newer content.
"""
from __future__ import annotations

import uuid

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    ForeignKey,
    Index,
    Integer,
    JSON,
    String,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, TimestampMixin, UUIDMixin

DOCUMENT_TYPES = (
    "general",
    "email",
    "report",
    "essay",
    "proposal",
    "resume",
    "other",
)


class Document(UUIDMixin, TimestampMixin, Base):
    __tablename__ = "documents"
    __table_args__ = (
        CheckConstraint(
            "document_type IN ('general','email','report','essay','proposal','resume','other')",
            name="ck_documents_type",
        ),
        Index("ix_documents_user_updated", "user_id", "updated_at"),
        Index("ix_documents_user_title", "user_id", "title"),
    )

    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    title: Mapped[str] = mapped_column(
        String(300), nullable=False, default="Untitled document"
    )
    # TipTap/ProseMirror JSON document. Nullable while a document is brand new.
    content: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    document_type: Mapped[str] = mapped_column(
        String(30), nullable=False, default="general", server_default="general"
    )
    is_archived: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False, server_default="false"
    )
    word_count: Mapped[int] = mapped_column(
        Integer, nullable=False, default=0, server_default="0"
    )
    preview: Mapped[str] = mapped_column(
        String(300), nullable=False, default="", server_default=""
    )
    version: Mapped[int] = mapped_column(
        Integer, nullable=False, default=1, server_default="1"
    )
