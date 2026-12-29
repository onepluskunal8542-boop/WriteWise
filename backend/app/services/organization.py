"""Phase 6 organisation settings service.

An organisation is always resolved from the authenticated user's own
``organization_id`` — clients never supply an organisation id, so reading or
modifying another organisation's settings is impossible by construction.
Preferences (default tone/language/document type) are stored in the existing
``settings`` JSON column with safe defaults for rows that predate Phase 6.
"""
from __future__ import annotations

from sqlalchemy.ext.asyncio import AsyncSession

from app.models.organization import (
    DEFAULT_ORG_DOCUMENT_TYPE,
    DEFAULT_ORG_LANGUAGE,
    DEFAULT_ORG_TONE,
    Organization,
)
from app.models.user import User, is_admin_role
from app.schemas.organization import OrganizationUpdateRequest

_PREF_KEYS = ("default_tone", "default_language", "default_document_type")


def _preferences(org: Organization) -> dict[str, str]:
    stored = org.settings if isinstance(org.settings, dict) else {}
    return {
        "default_tone": stored.get("default_tone") or DEFAULT_ORG_TONE,
        "default_language": stored.get("default_language") or DEFAULT_ORG_LANGUAGE,
        "default_document_type": stored.get("default_document_type")
        or DEFAULT_ORG_DOCUMENT_TYPE,
    }


def serialize_organization(org: Organization, *, is_admin: bool) -> dict:
    prefs = _preferences(org)
    return {
        "id": str(org.id),
        "name": org.name,
        "description": org.description or "",
        "website_url": org.website_url or "",
        "plan": org.plan or "free_trial",
        "default_tone": prefs["default_tone"],
        "default_language": prefs["default_language"],
        "default_document_type": prefs["default_document_type"],
        "is_admin": is_admin,
        "updated_at": org.updated_at,
    }


async def get_organization_for_user(
    db: AsyncSession, user: User
) -> Organization | None:
    """The organisation the user belongs to (None when unassigned)."""
    if user.organization_id is None:
        return None
    return await db.get(Organization, user.organization_id)


async def update_organization(
    db: AsyncSession, org: Organization, payload: OrganizationUpdateRequest
) -> Organization:
    """Apply a validated partial update and persist it."""
    if payload.name is not None:
        org.name = payload.name
    if payload.description is not None:
        org.description = payload.description
    if payload.website_url is not None:
        org.website_url = payload.website_url

    prefs = _preferences(org)
    for key in _PREF_KEYS:
        value = getattr(payload, key)
        if value is not None:
            prefs[key] = value
    org.settings = prefs

    await db.commit()
    await db.refresh(org)
    return org


def user_is_admin(user: User) -> bool:
    return is_admin_role(user.role)
