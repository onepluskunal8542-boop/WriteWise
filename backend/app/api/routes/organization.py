"""Phase 6 organisation settings routes — mounted under /api/v1/organization.

- ``GET /organization`` — any authenticated user views their own
  organisation's profile and preferences (read-only for Employees).
- ``PATCH /organization`` — Admin practical role only (SUPER_ADMIN /
  ORG_ADMIN); Employees receive 403. The organisation is always resolved
  from the caller's own account, never from client input.
"""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.user import User
from app.schemas.organization import (
    OrganizationResponse,
    OrganizationUpdateRequest,
)
from app.services.organization import (
    get_organization_for_user,
    serialize_organization,
    update_organization,
    user_is_admin,
)

router = APIRouter(prefix="/organization", tags=["organization"])


@router.get("", response_model=OrganizationResponse)
async def get_my_organization(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict:
    org = await get_organization_for_user(db, user)
    if org is None:
        raise HTTPException(
            status_code=404,
            detail="No organisation is assigned to your account yet.",
        )
    return serialize_organization(org, is_admin=user_is_admin(user))


@router.patch("", response_model=OrganizationResponse)
async def update_my_organization(
    payload: OrganizationUpdateRequest,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict:
    org = await get_organization_for_user(db, user)
    if org is None:
        raise HTTPException(
            status_code=404,
            detail="No organisation is assigned to your account yet.",
        )
    if not user_is_admin(user):
        raise HTTPException(
            status_code=403,
            detail="Only organisation admins can update organisation settings.",
        )
    org = await update_organization(db, org, payload)
    return serialize_organization(org, is_admin=True)
