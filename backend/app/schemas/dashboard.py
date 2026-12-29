"""Dashboard & analytics schemas.

All metrics are genuine aggregates over the signed-in user's persisted
documents and personal templates (Phase 5 data). There is no demo data:
a new user legitimately sees zeros and an empty recent list, and the UI
presents those as an honest empty state. (Phase 3 shipped labelled demo
placeholders before documents existed; they were replaced by these real
queries in the pre-Phase-7 integration pass.)
"""
from __future__ import annotations

import uuid
from datetime import datetime

from pydantic import BaseModel

from app.models.user import UserRole


class DashboardUser(BaseModel):
    id: uuid.UUID
    full_name: str
    email: str
    role: UserRole                # stored enum role (preserved)
    practical_role: str           # "admin" | "employee" (MVP access level)
    is_admin: bool
    is_active: bool
    created_at: datetime


class DashboardStats(BaseModel):
    total_documents: int           # all of the user's documents
    archived_documents: int
    total_words: int               # sum of stored per-document word counts
    personal_templates: int


class RecentDocumentItem(BaseModel):
    id: uuid.UUID
    title: str
    document_type: str
    is_archived: bool
    updated_at: datetime


class DashboardSummaryOut(BaseModel):
    user: DashboardUser
    stats: DashboardStats
    recent_documents: list[RecentDocumentItem]


# --- Analytics (GET /dashboard/analytics) -------------------------------


class AnalyticsByType(BaseModel):
    document_type: str
    count: int
    words: int


class AnalyticsActivityDay(BaseModel):
    date: str  # YYYY-MM-DD (UTC)
    documents_updated: int


class AnalyticsOut(BaseModel):
    total_documents: int
    archived_documents: int
    total_words: int
    average_words_per_document: float
    personal_templates: int
    documents_by_type: list[AnalyticsByType]
    activity_last_14_days: list[AnalyticsActivityDay]


# --- Organisation-wide analytics (Phase 7 completion, Admin only) -------


class OrganizationMemberAnalytics(BaseModel):
    user_id: uuid.UUID
    full_name: str
    email: str
    documents: int
    words: int
    archived_documents: int


class OrganizationAnalyticsOut(BaseModel):
    organization_id: uuid.UUID
    organization_name: str
    total_users: int
    active_users: int  # members with at least one document
    total_documents: int
    total_words: int
    archived_documents: int
    members: list[OrganizationMemberAnalytics]
