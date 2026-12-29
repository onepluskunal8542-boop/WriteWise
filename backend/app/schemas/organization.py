"""Phase 6 organisation settings schemas.

Strict by design: unknown fields are rejected, the organisation name must
be non-blank, and the website URL must be an absolute http(s) URL when set.
Preferences mirror the AI Studio tones and the Phase 5 document types.
"""
from __future__ import annotations

from datetime import datetime
from typing import Literal
from urllib.parse import urlparse

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.schemas.ai import Tone

Language = Literal["en", "hi", "es", "fr", "de"]
DocumentType = Literal[
    "general", "email", "report", "essay", "proposal", "resume", "other"
]


class OrganizationUpdateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str | None = Field(default=None, min_length=2, max_length=200)
    description: str | None = Field(default=None, max_length=1000)
    website_url: str | None = Field(default=None, max_length=500)
    default_tone: Tone | None = None
    default_language: Language | None = None
    default_document_type: DocumentType | None = None

    @field_validator("name", mode="after")
    @classmethod
    def _name_not_blank(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        if len(cleaned) < 2:
            raise ValueError("Organisation name must be at least 2 characters.")
        return cleaned

    @field_validator("description", mode="after")
    @classmethod
    def _description_stripped(cls, value: str | None) -> str | None:
        return value.strip() if value is not None else None

    @field_validator("website_url", mode="after")
    @classmethod
    def _website_url_valid(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        if cleaned == "":
            return ""
        parsed = urlparse(cleaned)
        if parsed.scheme not in ("http", "https") or not parsed.netloc:
            raise ValueError(
                "Enter a valid website URL starting with http:// or https://"
            )
        return cleaned


class OrganizationResponse(BaseModel):
    id: str
    name: str
    description: str
    website_url: str
    #: Stored plan identifier (e.g. "free_trial"). Billing is not enabled;
    #: the UI presents this honestly as a free preview plan.
    plan: str
    default_tone: str
    default_language: str
    default_document_type: str
    #: Whether the current user may edit these settings (Admin role).
    is_admin: bool
    updated_at: datetime
