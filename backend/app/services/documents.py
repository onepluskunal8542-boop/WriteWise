"""Document service (Phase 5): owner-scoped CRUD with derived fields.

Every query is filtered by user_id; another user's document is
indistinguishable from a missing one (callers map None → 404). Updates
are version-checked so an autosave from a stale editor tab can never
overwrite newer content (409).
"""
from __future__ import annotations

import uuid

from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.document import Document
from app.models.user import User
from app.schemas.document import DocumentCreate, DocumentUpdate
from app.services.rich_text import refresh_derived_fields


class DocumentConflictError(Exception):
    """The client's expected version does not match the stored version."""


class DocumentService:
    def __init__(self, db: AsyncSession) -> None:
        self.db = db

    async def create(self, user: User, payload: DocumentCreate) -> Document:
        document = Document(
            user_id=user.id,
            title=(payload.title or "Untitled document").strip() or "Untitled document",
            document_type=payload.document_type,
            content=payload.content,
            is_archived=False,
        )
        refresh_derived_fields(document)
        self.db.add(document)
        await self.db.commit()
        await self.db.refresh(document)
        return document

    async def get_owned(self, user: User, document_id: uuid.UUID) -> Document | None:
        result = await self.db.execute(
            select(Document).where(
                Document.id == document_id, Document.user_id == user.id
            )
        )
        return result.scalars().first()

    async def list_owned(
        self,
        user: User,
        *,
        search: str | None = None,
        document_type: str | None = None,
        sort: str = "updated_desc",
        archived: str = "active",
        page: int = 1,
        limit: int = 12,
    ) -> tuple[list[Document], int]:
        conditions = [Document.user_id == user.id]
        if archived == "active":
            conditions.append(Document.is_archived.is_(False))
        elif archived == "archived":
            conditions.append(Document.is_archived.is_(True))
        if document_type:
            conditions.append(Document.document_type == document_type)
        if search:
            pattern = f"%{search}%"
            conditions.append(
                or_(
                    Document.title.ilike(pattern),
                    Document.preview.ilike(pattern),
                )
            )

        total = (
            await self.db.execute(
                select(func.count()).select_from(Document).where(*conditions)
            )
        ).scalar_one()

        orderings = {
            "updated_desc": Document.updated_at.desc(),
            "updated_asc": Document.updated_at.asc(),
            "title": func.lower(Document.title).asc(),
            "word_count": Document.word_count.desc(),
        }
        result = await self.db.execute(
            select(Document)
            .where(*conditions)
            .order_by(orderings.get(sort, Document.updated_at.desc()))
            .offset((page - 1) * limit)
            .limit(limit)
        )
        return list(result.scalars()), int(total)

    async def update(
        self, document: Document, payload: DocumentUpdate
    ) -> Document:
        if payload.version is not None and payload.version != document.version:
            raise DocumentConflictError(
                f"Document has changed since version {payload.version}."
            )
        fields = payload.model_fields_set
        if "title" in fields and payload.title is not None:
            document.title = payload.title
        if "document_type" in fields and payload.document_type is not None:
            document.document_type = payload.document_type
        if "is_archived" in fields and payload.is_archived is not None:
            document.is_archived = payload.is_archived
        if "content" in fields:
            document.content = payload.content
            refresh_derived_fields(document)
        document.version += 1
        await self.db.commit()
        await self.db.refresh(document)
        return document

    async def duplicate(self, user: User, source: Document) -> Document:
        copy = Document(
            user_id=user.id,
            title=f"Copy of {source.title}"[:300],
            document_type=source.document_type,
            content=source.content,
            is_archived=False,
        )
        refresh_derived_fields(copy)
        self.db.add(copy)
        await self.db.commit()
        await self.db.refresh(copy)
        return copy

    async def delete(self, document: Document) -> None:
        await self.db.delete(document)
        await self.db.commit()
