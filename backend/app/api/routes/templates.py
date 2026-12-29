"""Template endpoints (Phase 5).

System templates (`sys-…` ids) are read-only: write attempts return 403.
Personal templates are owner-scoped (another user's template → 404).
`POST /templates/{id}/use` creates a fresh document from a template.
"""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.user import User
from app.schemas.document import DocumentDetailOut
from app.schemas.template import TemplateCreate, TemplateOut, TemplateUpdate
from app.services.templates import (
    SystemTemplateProtectedError,
    TemplateService,
)

router = APIRouter(prefix="/templates", tags=["Templates"])


@router.get("", response_model=list[TemplateOut])
async def list_templates(
    q: str | None = Query(default=None, max_length=200),
    category: str | None = None,
    scope: str = Query(default="all", pattern="^(all|system|mine)$"),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> list[TemplateOut]:
    return await TemplateService(db).list_templates(
        current_user, search=q, category=category, scope=scope
    )


@router.post("", response_model=TemplateOut, status_code=201)
async def create_template(
    payload: TemplateCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> TemplateOut:
    return await TemplateService(db).create_personal(current_user, payload)


@router.get("/{template_id}", response_model=TemplateOut)
async def get_template(
    template_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> TemplateOut:
    template = await TemplateService(db).get_template(current_user, template_id)
    if template is None:
        raise HTTPException(status_code=404, detail="Template not found.")
    return template


@router.patch("/{template_id}", response_model=TemplateOut)
async def update_template(
    template_id: str,
    payload: TemplateUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> TemplateOut:
    try:
        updated = await TemplateService(db).update_personal(
            current_user, template_id, payload
        )
    except SystemTemplateProtectedError:
        raise HTTPException(
            status_code=403, detail="System templates cannot be modified."
        ) from None
    if updated is None:
        raise HTTPException(status_code=404, detail="Template not found.")
    return updated


@router.delete("/{template_id}", status_code=204, response_model=None)
async def delete_template(
    template_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> None:
    try:
        deleted = await TemplateService(db).delete_personal(current_user, template_id)
    except SystemTemplateProtectedError:
        raise HTTPException(
            status_code=403, detail="System templates cannot be modified."
        ) from None
    if not deleted:
        raise HTTPException(status_code=404, detail="Template not found.")


@router.post("/{template_id}/use", response_model=DocumentDetailOut, status_code=201)
async def use_template(
    template_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> DocumentDetailOut:
    document = await TemplateService(db).use_template(current_user, template_id)
    if document is None:
        raise HTTPException(status_code=404, detail="Template not found.")
    return DocumentDetailOut.model_validate(document)
