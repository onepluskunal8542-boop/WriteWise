"""Template schemas (Phase 5).

System templates are served from code with synthetic `sys-…` string ids;
personal templates use UUIDs. Both share this output shape (`id` is
therefore a string). Timestamps are null for system templates.
"""
from __future__ import annotations

from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.models.template import TEMPLATE_CATEGORIES

TemplateCategory = Literal[
    "professional_emails",
    "business_reports",
    "academic_writing",
    "job_applications",
    "proposals",
    "general_communication",
]

assert set(TEMPLATE_CATEGORIES) == set(TemplateCategory.__args__)


def _validate_content(value: Any) -> Any:
    if value is None:
        return value
    if not isinstance(value, dict):
        raise ValueError("Content must be a structured rich-text document object.")
    return value


class TemplateCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title: str = Field(min_length=1, max_length=200)
    description: str = Field(default="", max_length=500)
    category: TemplateCategory
    content: dict[str, Any] | None = None

    @field_validator("content")
    @classmethod
    def _check_content(cls, value: Any) -> Any:
        return _validate_content(value)

    @field_validator("title")
    @classmethod
    def _title_nonblank(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Title cannot be blank.")
        return value


class TemplateUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title: str | None = Field(default=None, min_length=1, max_length=200)
    description: str | None = Field(default=None, max_length=500)
    category: TemplateCategory | None = None
    content: dict[str, Any] | None = None

    @field_validator("content")
    @classmethod
    def _check_content(cls, value: Any) -> Any:
        return _validate_content(value)

    @field_validator("title")
    @classmethod
    def _title_nonblank(cls, value: str | None) -> str | None:
        if value is not None:
            value = value.strip()
            if not value:
                raise ValueError("Title cannot be blank.")
        return value


class TemplateOut(BaseModel):
    id: str
    title: str
    description: str
    category: str
    content: dict[str, Any] | None = None
    preview: str = ""
    is_system: bool
    featured: bool = False
    created_at: datetime | None = None
    updated_at: datetime | None = None
