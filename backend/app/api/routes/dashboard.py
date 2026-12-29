"""Dashboard routes: GET /api/v1/dashboard/summary and /analytics.

Both endpoints aggregate the signed-in user's own persisted documents and
personal templates — genuine data only, no demo placeholders.
"""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.user import User, is_admin_role
from app.schemas.dashboard import (
    AnalyticsOut,
    DashboardSummaryOut,
    OrganizationAnalyticsOut,
)
from app.services.dashboard import (
    get_analytics,
    get_dashboard_summary,
    get_organization_analytics,
)

router = APIRouter(prefix="/dashboard", tags=["dashboard"])


@router.get("/summary", response_model=DashboardSummaryOut)
async def dashboard_summary(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> DashboardSummaryOut:
    return await get_dashboard_summary(db, current_user)


@router.get("/analytics", response_model=AnalyticsOut)
async def dashboard_analytics(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> AnalyticsOut:
    return await get_analytics(db, current_user)


@router.get("/analytics/organization", response_model=OrganizationAnalyticsOut)
async def dashboard_organization_analytics(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> OrganizationAnalyticsOut:
    """Whole-organisation analytics (Phase 7 completion). Admin role only."""
    result = await get_organization_analytics(db, current_user)
    if result is None:
        raise HTTPException(
            status_code=404,
            detail="No organisation is assigned to your account yet.",
        )
    if not is_admin_role(current_user.role):
        raise HTTPException(
            status_code=403,
            detail="Only organisation admins can view organisation-wide analytics.",
        )
    return result
