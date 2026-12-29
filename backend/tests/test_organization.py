"""Phase 6 tests: organisation profile + settings and role-based access.

Covers: admin read/update with persistence, employee read-only access
(backend-enforced 403 on writes), manager treated as employee-level,
unauthenticated rejection, users without an organisation (404), strict
cross-organisation isolation (the org is always resolved from the caller's
own account), and validation of every updatable field.
"""
from __future__ import annotations

import uuid

import pytest
from sqlalchemy import select

from app.core.security import get_password_hash
from app.models.organization import Organization
from app.models.user import User, UserRole

PASSWORD = "Passw0rd1"


async def make_org(db_session_maker, name="Acme Ltd", slug="acme") -> uuid.UUID:
    async with db_session_maker() as session:
        org = Organization(
            name=name,
            slug=slug,
            description="Widgets, Inc.",
            website_url="https://acme.example.com",
            is_active=True,
        )
        session.add(org)
        await session.commit()
        await session.refresh(org)
        return org.id


async def make_user(
    client_db_maker,
    email,
    role=UserRole.EMPLOYEE,
    name="Test User",
    organization_id=None,
):
    async with client_db_maker() as session:
        user = User(
            email=email,
            full_name=name,
            hashed_password=get_password_hash(PASSWORD),
            role=role,
            is_active=True,
            organization_id=organization_id,
        )
        session.add(user)
        await session.commit()
        await session.refresh(user)
        return user.id


async def login_token(client, email, password=PASSWORD) -> str:
    resp = await client.post(
        "/api/v1/auth/login", json={"email": email, "password": password}
    )
    assert resp.status_code == 200, resp.text
    return resp.json()["access_token"]


def bearer(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


async def setup_org_users(client, db_session_maker):
    """One org with an admin + employee; returns (org_id, admin_tok, emp_tok)."""
    org_id = await make_org(db_session_maker)
    await make_user(
        db_session_maker, "org.admin@example.com",
        role=UserRole.ORG_ADMIN, organization_id=org_id,
    )
    await make_user(
        db_session_maker, "org.employee@example.com",
        role=UserRole.EMPLOYEE, organization_id=org_id,
    )
    admin_tok = await login_token(client, "org.admin@example.com")
    emp_tok = await login_token(client, "org.employee@example.com")
    return org_id, admin_tok, emp_tok


# --------------------------------------------------------------------- reads
@pytest.mark.asyncio
async def test_admin_can_view_organisation_with_defaults(client, db_session_maker):
    org_id, admin_tok, _ = await setup_org_users(client, db_session_maker)
    resp = await client.get("/api/v1/organization", headers=bearer(admin_tok))
    assert resp.status_code == 200, resp.text
    body = resp.json()
    assert body["id"] == str(org_id)
    assert body["name"] == "Acme Ltd"
    assert body["description"] == "Widgets, Inc."
    assert body["website_url"] == "https://acme.example.com"
    # Preferences default sensibly for rows that predate Phase 6.
    assert body["default_tone"] == "professional"
    assert body["default_language"] == "en"
    assert body["default_document_type"] == "general"
    assert body["is_admin"] is True


@pytest.mark.asyncio
async def test_employee_can_view_organisation_read_only(client, db_session_maker):
    _, _, emp_tok = await setup_org_users(client, db_session_maker)
    resp = await client.get("/api/v1/organization", headers=bearer(emp_tok))
    assert resp.status_code == 200, resp.text
    body = resp.json()
    assert body["name"] == "Acme Ltd"
    assert body["is_admin"] is False


@pytest.mark.asyncio
async def test_organization_requires_auth(client):
    assert (await client.get("/api/v1/organization")).status_code == 401
    assert (
        (await client.patch("/api/v1/organization", json={"name": "New Name"})).status_code
        == 401
    )


@pytest.mark.asyncio
async def test_user_without_organisation_gets_404(client, db_session_maker):
    await make_user(db_session_maker, "solo.admin@example.com", role=UserRole.ORG_ADMIN)
    tok = await login_token(client, "solo.admin@example.com")
    assert (await client.get("/api/v1/organization", headers=bearer(tok))).status_code == 404
    assert (
        (await client.patch(
            "/api/v1/organization", json={"name": "Solo Org"}, headers=bearer(tok)
        )).status_code
        == 404
    )


# -------------------------------------------------------------------- writes
@pytest.mark.asyncio
async def test_admin_update_persists(client, db_session_maker):
    _, admin_tok, _ = await setup_org_users(client, db_session_maker)
    resp = await client.patch(
        "/api/v1/organization",
        json={
            "name": "Acme Global Ltd",
            "description": "Global widgets.",
            "website_url": "https://www.acme-global.example.com",
            "default_tone": "friendly",
            "default_language": "hi",
            "default_document_type": "email",
        },
        headers=bearer(admin_tok),
    )
    assert resp.status_code == 200, resp.text
    body = resp.json()
    assert body["name"] == "Acme Global Ltd"
    assert body["default_tone"] == "friendly"
    assert body["default_language"] == "hi"
    assert body["default_document_type"] == "email"

    # Persisted: a fresh GET (new request, same DB) returns the new values,
    # and the raw row holds the preferences in its settings JSON.
    again = await client.get("/api/v1/organization", headers=bearer(admin_tok))
    assert again.json()["name"] == "Acme Global Ltd"
    assert again.json()["website_url"] == "https://www.acme-global.example.com"
    async with db_session_maker() as session:
        org = (await session.execute(select(Organization))).scalars().first()
        assert org.settings["default_tone"] == "friendly"
        assert org.settings["default_language"] == "hi"


@pytest.mark.asyncio
async def test_partial_update_leaves_other_fields(client, db_session_maker):
    _, admin_tok, _ = await setup_org_users(client, db_session_maker)
    resp = await client.patch(
        "/api/v1/organization",
        json={"description": "Only the description changes."},
        headers=bearer(admin_tok),
    )
    assert resp.status_code == 200, resp.text
    body = resp.json()
    assert body["description"] == "Only the description changes."
    assert body["name"] == "Acme Ltd"
    assert body["website_url"] == "https://acme.example.com"


@pytest.mark.asyncio
async def test_employee_cannot_update_organisation(client, db_session_maker):
    _, _, emp_tok = await setup_org_users(client, db_session_maker)
    resp = await client.patch(
        "/api/v1/organization",
        json={"name": "Hostile Takeover"},
        headers=bearer(emp_tok),
    )
    assert resp.status_code == 403, resp.text
    after = await client.get("/api/v1/organization", headers=bearer(emp_tok))
    assert after.json()["name"] == "Acme Ltd"


@pytest.mark.asyncio
async def test_manager_is_employee_level_for_settings(client, db_session_maker):
    org_id = await make_org(db_session_maker)
    await make_user(
        db_session_maker, "mgr@example.com",
        role=UserRole.MANAGER, organization_id=org_id,
    )
    tok = await login_token(client, "mgr@example.com")
    got = await client.get("/api/v1/organization", headers=bearer(tok))
    assert got.status_code == 200
    assert got.json()["is_admin"] is False
    assert (
        (await client.patch(
            "/api/v1/organization", json={"name": "Nope"}, headers=bearer(tok)
        )).status_code
        == 403
    )


# --------------------------------------------------------------- cross-org
@pytest.mark.asyncio
async def test_organisations_are_isolated(client, db_session_maker):
    org_a = await make_org(db_session_maker, name="Org A", slug="org-a")
    org_b = await make_org(
        db_session_maker, name="Org B", slug="org-b"
    )
    # Give B distinctive stored values via a direct row update.
    async with db_session_maker() as session:
        b_row = await session.get(Organization, org_b)
        b_row.description = "B-desc"
        b_row.settings = {"default_tone": "formal"}
        await session.commit()
    await make_user(
        db_session_maker, "a.admin@example.com",
        role=UserRole.ORG_ADMIN, organization_id=org_a,
    )
    await make_user(
        db_session_maker, "b.admin@example.com",
        role=UserRole.ORG_ADMIN, organization_id=org_b,
    )
    tok_a = await login_token(client, "a.admin@example.com")
    tok_b = await login_token(client, "b.admin@example.com")

    # A sees only A; B sees only B (with its own stored preferences).
    body_a = (await client.get("/api/v1/organization", headers=bearer(tok_a))).json()
    body_b = (await client.get("/api/v1/organization", headers=bearer(tok_b))).json()
    assert body_a["id"] == str(org_a) and body_a["name"] == "Org A"
    assert body_b["id"] == str(org_b) and body_b["name"] == "Org B"
    assert body_b["description"] == "B-desc"
    assert body_b["default_tone"] == "formal"

    # A's update lands on A only — B is untouched.
    patched = await client.patch(
        "/api/v1/organization",
        json={"name": "Org A Renamed", "default_tone": "concise"},
        headers=bearer(tok_a),
    )
    assert patched.status_code == 200
    body_b2 = (await client.get("/api/v1/organization", headers=bearer(tok_b))).json()
    assert body_b2["name"] == "Org B"
    assert body_b2["default_tone"] == "formal"


# ---------------------------------------------------------------- validation
@pytest.mark.asyncio
async def test_update_validation(client, db_session_maker):
    _, admin_tok, _ = await setup_org_users(client, db_session_maker)
    bad_payloads = [
        {"name": "   "},                       # blank after strip
        {"name": "x"},                          # too short
        {"name": "n" * 201},                    # too long
        {"website_url": "not-a-url"},           # no scheme/host
        {"website_url": "ftp://example.com"},   # wrong scheme
        {"default_tone": "rude"},               # unknown tone
        {"default_language": "xx"},             # unknown language
        {"default_document_type": "novel"},     # unknown document type
        {"plan": "enterprise"},                 # unknown field (strict)
    ]
    for payload in bad_payloads:
        resp = await client.patch(
            "/api/v1/organization", json=payload, headers=bearer(admin_tok)
        )
        assert resp.status_code == 422, (payload, resp.text)

    # Nothing was changed by the rejected payloads.
    after = await client.get("/api/v1/organization", headers=bearer(admin_tok))
    assert after.json()["name"] == "Acme Ltd"


@pytest.mark.asyncio
async def test_plan_is_exposed_transparently(client, db_session_maker):
    # Phase 7 completion: the stored plan is surfaced read-only so the UI can
    # present it honestly ("Free preview — billing not enabled").
    _, admin_tok, emp_tok = await setup_org_users(client, db_session_maker)
    for tok in (admin_tok, emp_tok):
        resp = await client.get("/api/v1/organization", headers=bearer(tok))
        assert resp.status_code == 200, resp.text
        assert resp.json()["plan"] == "free_trial"


@pytest.mark.asyncio
async def test_website_url_can_be_cleared(client, db_session_maker):
    _, admin_tok, _ = await setup_org_users(client, db_session_maker)
    resp = await client.patch(
        "/api/v1/organization", json={"website_url": ""}, headers=bearer(admin_tok)
    )
    assert resp.status_code == 200, resp.text
    assert resp.json()["website_url"] == ""
