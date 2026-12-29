"""Document schemas (Phase 5). Content is TipTap JSON; lists omit the body."""
from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.models.document import DOCUMENT_TYPES

DocumentType = Literal["general", "email", "report", "essay", "proposal", "resume", "other"]

assert set(DOCUMENT_TYPES) == set(DocumentType.__args__)  # schema/model parity


def _validate_content(value: Any) -> Any:
    if value is None:
        return value
    if not isinstance(value, dict):
        raise ValueError("Content must be a structured rich-text document object.")
    return value


class DocumentCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title: str | None = Field(default=None, max_length=300)
    document_type: DocumentType = "general"
    content: dict[str, Any] | None = None

    @field_validator("content")
    @classmethod
    def _check_content(cls, value: Any) -> Any:
        return _validate_content(value)

    @field_validator("title")
    @classmethod
    def _title_nonblank(cls, value: str | None) -> str | None:
        if value is not None and not value.strip():
            raise ValueError("Title cannot be blank.")
        return value.strip() if value else value


class DocumentUpdate(BaseModel):
    """Partial update. `version` is the expected current version (409 if stale)."""

    model_config = ConfigDict(extra="forbid")

    title: str | None = Field(default=None, min_length=1, max_length=300)
    document_type: DocumentType | None = None
    content: dict[str, Any] | None = None
    is_archived: bool | None = None
    version: int | None = Field(default=None, ge=1)

    @field_validator("content")
    @classmethod
    def _check_content(cls, value: Any) -> Any:
        return _validate_content(value)

    @field_validator("title")
    @classmethod
    def _title_nonblank(cls, value: str | None) -> str | None:
        if value is not None and not value.strip():
            raise ValueError("Title cannot be blank.")
        return value.strip() if value else value


class DocumentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    title: str
    document_type: str
    is_archived: bool
    word_count: int
    preview: str
    version: int
    created_at: datetime
    updated_at: datetime


class DocumentDetailOut(DocumentOut):
    content: dict[str, Any] | None = None


class DocumentListOut(BaseModel):
    items: list[DocumentOut]
    total: int
    page: int
    limit: int
