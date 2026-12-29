"""Admin user-management service (Phase 3).

Practical MVP roles: admins manage accounts (list, role between Admin/
Employee, activate/deactivate). Guards keep the system usable:
- you cannot change your own role or deactivate your own account,
- Super Admin accounts are not modifiable through these endpoints,
- the last remaining admin cannot be demoted/deactivated.
Permissions (actor must be an admin) are enforced in `api.deps.get_admin_user`
before this service runs; these business guards live here as a second layer.
"""
from __future__ import annotations

import uuid

from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.user import (
    PRACTICAL_ADMIN_ROLES,
    User,
    UserRole,
    is_admin_role,
    practical_role,
)
from app.schemas.admin import AdminUserOut


class AdminServiceError(Exception):
    def __init__(self, status_code: int, detail: str) -> None:
        self.status_code = status_code
        self.detail = detail
        super().__init__(detail)


def _to_out(user: User) -> AdminUserOut:
    return AdminUserOut(
        id=user.id,
        full_name=user.full_name,
        email=user.email,
        role=user.role,
        practical_role=practical_role(user.role),
        is_admin=is_admin_role(user.role),
        is_active=user.is_active,
        created_at=user.created_at,
    )


class AdminService:
    def __init__(self, db: AsyncSession) -> None:
        self.db = db

    async def list_users(self, search: str | None) -> list[AdminUserOut]:
        stmt = select(User).order_by(User.created_at.asc())
        term = (search or "").strip()
        if term:
            like = f"%{term}%"
            stmt = stmt.where(
                or_(User.full_name.ilike(like), User.email.ilike(like))
            )
        result = await self.db.execute(stmt)
        return [_to_out(u) for u in result.scalars().all()]

    async def _get_target(self, user_id: uuid.UUID) -> User:
        target = await self.db.get(User, user_id)
        if target is None:
            raise AdminServiceError(404, "User not found.")
        return target

    async def _admin_count(self) -> int:
        result = await self.db.execute(
            select(func.count()).select_from(User).where(
                User.role.in_(sorted(PRACTICAL_ADMIN_ROLES, key=str))
            )
        )
        return int(result.scalar_one())

    async def update_role(
        self, *, actor: User, target_id: uuid.UUID, practical: str
    ) -> AdminUserOut:
        target = await self._get_target(target_id)
        if target.id == actor.id:
            raise AdminServiceError(400, "You cannot change your own role.")
        if target.role == UserRole.SUPER_ADMIN:
            raise AdminServiceError(
                400, "Super Admin accounts cannot be modified here."
            )
        new_role = UserRole.ORG_ADMIN if practical == "admin" else UserRole.EMPLOYEE
        if target.role == new_role:
            return _to_out(target)
        if (
            practical == "employee"
            and is_admin_role(target.role)
            and await self._admin_count() <= 1
        ):
            raise AdminServiceError(
                400, "Cannot demote the last remaining admin account."
            )
        target.role = new_role
        await self.db.commit()
        await self.db.refresh(target)
        return _to_out(target)

    async def update_status(
        self, *, actor: User, target_id: uuid.UUID, is_active: bool
    ) -> AdminUserOut:
        target = await self._get_target(target_id)
        if target.id == actor.id and not is_active:
            raise AdminServiceError(
                400, "You cannot deactivate your own account."
            )
        if target.role == UserRole.SUPER_ADMIN and not is_active:
            raise AdminServiceError(
                400, "Super Admin accounts cannot be deactivated here."
            )
        if (
            not is_active
            and target.is_active
            and is_admin_role(target.role)
            and await self._admin_count() <= 1
        ):
            raise AdminServiceError(
                400, "Cannot deactivate the last remaining admin account."
            )
        target.is_active = is_active
        await self.db.commit()
        await self.db.refresh(target)
        return _to_out(target)
