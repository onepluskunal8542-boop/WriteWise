"""Admin user-management routes (Phase 3): /api/v1/admin/users*.

Every endpoint requires an Admin-level role (enforced by `get_admin_user`);
business guards (self-change, last-admin, Super Admin protection) live in
`AdminService`. Password material is never returned.
"""
from __future__ import annotations

import uuid

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_admin_user
from app.core.database import get_db
from app.models.user import User
from app.schemas.admin import (
    AdminUserOut,
    RoleUpdateRequest,
    StatusUpdateRequest,
)
from app.services.admin import AdminService, AdminServiceError

router = APIRouter(prefix="/admin", tags=["admin"])


def _raise(error: AdminServiceError) -> None:
    raise HTTPException(status_code=error.status_code, detail=error.detail)


@router.get("/users", response_model=list[AdminUserOut])
async def list_users(
    search: str | None = None,
    admin: User = Depends(get_admin_user),
    db: AsyncSession = Depends(get_db),
) -> list[AdminUserOut]:
    return await AdminService(db).list_users(search)


@router.patch("/users/{user_id}/role", response_model=AdminUserOut)
async def update_user_role(
    user_id: uuid.UUID,
    payload: RoleUpdateRequest,
    admin: User = Depends(get_admin_user),
    db: AsyncSession = Depends(get_db),
) -> AdminUserOut:
    try:
        return await AdminService(db).update_role(
            actor=admin, target_id=user_id, practical=payload.role
        )
    except AdminServiceError as exc:
        _raise(exc)
        raise  # unreachable; keeps type checkers happy


@router.patch("/users/{user_id}/status", response_model=AdminUserOut)
async def update_user_status(
    user_id: uuid.UUID,
    payload: StatusUpdateRequest,
    admin: User = Depends(get_admin_user),
    db: AsyncSession = Depends(get_db),
) -> AdminUserOut:
    try:
        return await AdminService(db).update_status(
            actor=admin, target_id=user_id, is_active=payload.is_active
        )
    except AdminServiceError as exc:
        _raise(exc)
        raise  # unreachable
