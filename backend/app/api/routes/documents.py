"""Document endpoints (Phase 5). All routes are owner-scoped: another
user's document behaves exactly like a missing one (404)."""
from __future__ import annotations

import uuid

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.user import User
from app.schemas.document import (
    DocumentCreate,
    DocumentDetailOut,
    DocumentListOut,
    DocumentOut,
    DocumentType,
    DocumentUpdate,
)
from app.services.documents import DocumentConflictError, DocumentService

router = APIRouter(prefix="/documents", tags=["Documents"])

_SORTS = ("updated_desc", "updated_asc", "title", "word_count")


async def _get_owned_or_404(
    service: DocumentService, user: User, document_id: uuid.UUID
):
    document = await service.get_owned(user, document_id)
    if document is None:
        raise HTTPException(status_code=404, detail="Document not found.")
    return document


@router.get("", response_model=DocumentListOut)
async def list_documents(
    q: str | None = Query(default=None, max_length=200),
    document_type: DocumentType | None = None,
    sort: str = Query(default="updated_desc"),
    archived: str = Query(default="active", pattern="^(active|archived|all)$"),
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=12, ge=1, le=50),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> DocumentListOut:
    if sort not in _SORTS:
        raise HTTPException(status_code=422, detail="Invalid sort option.")
    items, total = await DocumentService(db).list_owned(
        current_user,
        search=q,
        document_type=document_type,
        sort=sort,
        archived=archived,
        page=page,
        limit=limit,
    )
    return DocumentListOut(
        items=[DocumentOut.model_validate(item) for item in items],
        total=total,
        page=page,
        limit=limit,
    )


@router.post("", response_model=DocumentDetailOut, status_code=201)
async def create_document(
    payload: DocumentCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> DocumentDetailOut:
    document = await DocumentService(db).create(current_user, payload)
    return DocumentDetailOut.model_validate(document)


@router.get("/{document_id}", response_model=DocumentDetailOut)
async def get_document(
    document_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> DocumentDetailOut:
    document = await _get_owned_or_404(DocumentService(db), current_user, document_id)
    return DocumentDetailOut.model_validate(document)


@router.patch("/{document_id}", response_model=DocumentDetailOut)
async def update_document(
    document_id: uuid.UUID,
    payload: DocumentUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> DocumentDetailOut:
    service = DocumentService(db)
    document = await _get_owned_or_404(service, current_user, document_id)
    try:
        updated = await service.update(document, payload)
    except DocumentConflictError:
        raise HTTPException(
            status_code=409,
            detail="This document was changed elsewhere. Reload it before saving again.",
        ) from None
    return DocumentDetailOut.model_validate(updated)


@router.delete("/{document_id}", status_code=204, response_model=None)
async def delete_document(
    document_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> None:
    service = DocumentService(db)
    document = await _get_owned_or_404(service, current_user, document_id)
    await service.delete(document)


@router.post("/{document_id}/duplicate", response_model=DocumentDetailOut, status_code=201)
async def duplicate_document(
    document_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> DocumentDetailOut:
    service = DocumentService(db)
    document = await _get_owned_or_404(service, current_user, document_id)
    copy = await service.duplicate(current_user, document)
    return DocumentDetailOut.model_validate(copy)
