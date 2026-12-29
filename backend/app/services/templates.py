"""Template service (Phase 5).

System templates are served from `templates_data.py` (immutable, synthetic
`sys-…` ids). Personal templates are owner-scoped DB rows. `use` creates a
brand-new document from any visible template and never touches existing
documents.
"""
from __future__ import annotations

import uuid

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.document import Document
from app.models.template import Template
from app.models.user import User
from app.schemas.template import TemplateCreate, TemplateOut, TemplateUpdate
from app.services.rich_text import (
    extract_text,
    make_preview,
    refresh_derived_fields,
    text_to_rich_doc,
)
from app.services.templates_data import SYSTEM_TEMPLATES

# Template category → document type for documents created from a template.
CATEGORY_TO_DOCUMENT_TYPE = {
    "professional_emails": "email",
    "business_reports": "report",
    "academic_writing": "essay",
    "job_applications": "resume",
    "proposals": "proposal",
    "general_communication": "general",
}


class SystemTemplateProtectedError(Exception):
    """Raised when a write targets a predefined system template."""


def _system_out(entry: dict) -> TemplateOut:
    content = text_to_rich_doc(entry["content_text"])
    return TemplateOut(
        id=entry["id"],
        title=entry["title"],
        description=entry["description"],
        category=entry["category"],
        content=content,
        preview=make_preview(entry["content_text"]),
        is_system=True,
        featured=bool(entry.get("featured", False)),
        created_at=None,
        updated_at=None,
    )


def _personal_out(template: Template) -> TemplateOut:
    return TemplateOut(
        id=str(template.id),
        title=template.title,
        description=template.description,
        category=template.category,
        content=template.content,
        preview=make_preview(extract_text(template.content)),
        is_system=False,
        featured=False,
        created_at=template.created_at,
        updated_at=template.updated_at,
    )


def _find_system(template_id: str) -> dict | None:
    for entry in SYSTEM_TEMPLATES:
        if entry["id"] == template_id:
            return entry
    return None


class TemplateService:
    def __init__(self, db: AsyncSession) -> None:
        self.db = db

    async def list_templates(
        self,
        user: User,
        *,
        search: str | None = None,
        category: str | None = None,
        scope: str = "all",
    ) -> list[TemplateOut]:
        results: list[TemplateOut] = []

        if scope in ("all", "system"):
            needle = (search or "").lower()
            for entry in SYSTEM_TEMPLATES:
                if category and entry["category"] != category:
                    continue
                if needle and needle not in (
                    entry["title"].lower(),
                    entry["description"].lower(),
                    entry["content_text"].lower(),
                ):
                    continue
                results.append(_system_out(entry))

        if scope in ("all", "mine"):
            rows = await self._personal_rows(user, search=search, category=category)
            results.extend(_personal_out(row) for row in rows)

        # Featured system templates bubble up within the system group (stable).
        system = [t for t in results if t.is_system]
        personal = [t for t in results if not t.is_system]
        system.sort(key=lambda t: (not t.featured, t.title.lower()))
        return system + personal

    async def _personal_rows(
        self, user: User, *, search: str | None, category: str | None
    ) -> list[Template]:
        stmt = select(Template).where(Template.user_id == user.id)
        if category:
            stmt = stmt.where(Template.category == category)
        result = await self.db.execute(stmt.order_by(Template.updated_at.desc()))
        rows = list(result.scalars())
        if search:
            needle = search.lower()
            rows = [
                row
                for row in rows
                if needle in row.title.lower()
                or needle in (row.description or "").lower()
                or needle in extract_text(row.content).lower()
            ]
        return rows

    async def get_template(self, user: User, template_id: str) -> TemplateOut | None:
        system = _find_system(template_id)
        if system is not None:
            return _system_out(system)
        row = await self._get_personal(user, template_id)
        return _personal_out(row) if row else None

    async def _get_personal(
        self, user: User, template_id: str
    ) -> Template | None:
        try:
            parsed = uuid.UUID(template_id)
        except (ValueError, TypeError):
            return None
        result = await self.db.execute(
            select(Template).where(
                Template.id == parsed, Template.user_id == user.id
            )
        )
        return result.scalars().first()

    async def create_personal(
        self, user: User, payload: TemplateCreate
    ) -> TemplateOut:
        template = Template(
            user_id=user.id,
            title=payload.title,
            description=payload.description,
            category=payload.category,
            content=payload.content,
            is_system=False,
        )
        self.db.add(template)
        await self.db.commit()
        await self.db.refresh(template)
        return _personal_out(template)

    async def update_personal(
        self, user: User, template_id: str, payload: TemplateUpdate
    ) -> TemplateOut | None:
        if _find_system(template_id) is not None:
            raise SystemTemplateProtectedError(template_id)
        row = await self._get_personal(user, template_id)
        if row is None:
            return None
        fields = payload.model_fields_set
        if "title" in fields and payload.title is not None:
            row.title = payload.title
        if "description" in fields and payload.description is not None:
            row.description = payload.description
        if "category" in fields and payload.category is not None:
            row.category = payload.category
        if "content" in fields:
            row.content = payload.content
        await self.db.commit()
        await self.db.refresh(row)
        return _personal_out(row)

    async def delete_personal(self, user: User, template_id: str) -> bool:
        if _find_system(template_id) is not None:
            raise SystemTemplateProtectedError(template_id)
        row = await self._get_personal(user, template_id)
        if row is None:
            return False
        await self.db.delete(row)
        await self.db.commit()
        return True

    async def use_template(self, user: User, template_id: str) -> Document | None:
        """Create a new document from a visible template (never overwrites)."""
        resolved = await self.get_template(user, template_id)
        if resolved is None:
            return None
        document = Document(
            user_id=user.id,
            title=resolved.title,
            document_type=CATEGORY_TO_DOCUMENT_TYPE.get(resolved.category, "general"),
            content=resolved.content,
            is_archived=False,
        )
        refresh_derived_fields(document)
        self.db.add(document)
        await self.db.commit()
        await self.db.refresh(document)
        return document
