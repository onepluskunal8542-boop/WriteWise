"""Dashboard & analytics service.

Every number is computed from the signed-in user's persisted rows
(documents from Phase 5, personal templates) — nothing is hardcoded.
Aggregations run in Python over the user's own rows, which is fine at
MVP scale and keeps behaviour identical on SQLite (tests) and PostgreSQL.
"""
from __future__ import annotations

from collections import Counter, defaultdict
from datetime import datetime, timedelta, timezone

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.document import Document
from app.models.organization import Organization
from app.models.template import Template
from app.models.user import User, is_admin_role, practical_role
from app.schemas.dashboard import (
    AnalyticsActivityDay,
    AnalyticsByType,
    AnalyticsOut,
    DashboardStats,
    DashboardSummaryOut,
    DashboardUser,
    OrganizationAnalyticsOut,
    OrganizationMemberAnalytics,
    RecentDocumentItem,
)


async def _user_documents(db: AsyncSession, user: User) -> list[Document]:
    result = await db.execute(
        select(Document)
        .where(Document.user_id == user.id)
        .order_by(Document.updated_at.desc())
    )
    return list(result.scalars().all())


async def _personal_template_count(db: AsyncSession, user: User) -> int:
    result = await db.execute(
        select(func.count())
        .select_from(Template)
        .where(Template.user_id == user.id, Template.is_system.is_(False))
    )
    return int(result.scalar_one())


def _stats(docs: list[Document], personal_templates: int) -> DashboardStats:
    return DashboardStats(
        total_documents=len(docs),
        archived_documents=sum(1 for d in docs if d.is_archived),
        total_words=sum(d.word_count or 0 for d in docs),
        personal_templates=personal_templates,
    )


async def get_dashboard_summary(db: AsyncSession, user: User) -> DashboardSummaryOut:
    docs = await _user_documents(db, user)
    recent = [
        RecentDocumentItem(
            id=d.id,
            title=d.title,
            document_type=d.document_type,
            is_archived=d.is_archived,
            updated_at=d.updated_at,
        )
        for d in docs[:5]
    ]
    return DashboardSummaryOut(
        user=DashboardUser(
            id=user.id,
            full_name=user.full_name,
            email=user.email,
            role=user.role,
            practical_role=practical_role(user.role),
            is_admin=is_admin_role(user.role),
            is_active=user.is_active,
            created_at=user.created_at,
        ),
        stats=_stats(docs, await _personal_template_count(db, user)),
        recent_documents=recent,
    )


async def get_analytics(db: AsyncSession, user: User) -> AnalyticsOut:
    docs = await _user_documents(db, user)
    stats = _stats(docs, await _personal_template_count(db, user))

    by_type_counts: Counter[str] = Counter()
    by_type_words: defaultdict[str, int] = defaultdict(int)
    for d in docs:
        by_type_counts[d.document_type] += 1
        by_type_words[d.document_type] += d.word_count or 0
    documents_by_type = [
        AnalyticsByType(
            document_type=t,
            count=by_type_counts[t],
            words=by_type_words[t],
        )
        for t in sorted(by_type_counts)
    ]

    today = datetime.now(timezone.utc).date()
    days = [today - timedelta(days=i) for i in range(13, -1, -1)]
    per_day: Counter[str] = Counter()
    for d in docs:
        updated = d.updated_at
        if updated is None:
            continue
        if updated.tzinfo is None:
            updated = updated.replace(tzinfo=timezone.utc)
        per_day[updated.date().isoformat()] += 1
    activity = [
        AnalyticsActivityDay(
            date=day.isoformat(), documents_updated=per_day.get(day.isoformat(), 0)
        )
        for day in days
    ]

    total = stats.total_documents
    return AnalyticsOut(
        total_documents=total,
        archived_documents=stats.archived_documents,
        total_words=stats.total_words,
        average_words_per_document=(stats.total_words / total) if total else 0.0,
        personal_templates=stats.personal_templates,
        documents_by_type=documents_by_type,
        activity_last_14_days=activity,
    )


async def get_organization_analytics(
    db: AsyncSession, user: User
) -> OrganizationAnalyticsOut | None:
    """Whole-organisation aggregates for Admin callers (Phase 7 completion).

    Returns None when the caller has no organisation. Permission checks live
    in the route; this function only aggregates the caller's own org.
    """
    if user.organization_id is None:
        return None
    org = await db.get(Organization, user.organization_id)
    if org is None:
        return None

    members_result = await db.execute(
        select(User)
        .where(User.organization_id == org.id)
        .order_by(User.full_name.asc())
    )
    members = list(members_result.scalars().all())
    member_ids = [m.id for m in members]

    per_user: dict[str, dict[str, int]] = {
        str(m.id): {"documents": 0, "words": 0, "archived_documents": 0}
        for m in members
    }
    total_documents = 0
    total_words = 0
    archived_documents = 0
    if member_ids:
        docs_result = await db.execute(
            select(Document).where(Document.user_id.in_(member_ids))
        )
        for d in docs_result.scalars().all():
            row = per_user[str(d.user_id)]
            row["documents"] += 1
            row["words"] += d.word_count or 0
            if d.is_archived:
                row["archived_documents"] += 1
            total_documents += 1
            total_words += d.word_count or 0
            archived_documents += 1 if d.is_archived else 0

    return OrganizationAnalyticsOut(
        organization_id=org.id,
        organization_name=org.name,
        total_users=len(members),
        active_users=sum(1 for row in per_user.values() if row["documents"] > 0),
        total_documents=total_documents,
        total_words=total_words,
        archived_documents=archived_documents,
        members=[
            OrganizationMemberAnalytics(
                user_id=m.id,
                full_name=m.full_name,
                email=m.email,
                documents=per_user[str(m.id)]["documents"],
                words=per_user[str(m.id)]["words"],
                archived_documents=per_user[str(m.id)]["archived_documents"],
            )
            for m in members
        ],
    )
