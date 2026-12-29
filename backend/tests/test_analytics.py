"""Integration-pass tests: genuine dashboard analytics from persisted data.

Verifies that dashboard summary + analytics are computed from the user's
real documents/templates (no demo placeholders), that counts update as
documents are created/archived, that users only ever see their own data,
and that a brand-new user gets honest zeroes with a full 14-day series.
"""
from __future__ import annotations

import pytest

from app.core.security import get_password_hash
from app.models.user import User, UserRole

PASSWORD = "Passw0rd1"


async def login_token(client, email, password=PASSWORD) -> str:
    resp = await client.post(
        "/api/v1/auth/login", json={"email": email, "password": password}
    )
    assert resp.status_code == 200, resp.text
    return resp.json()["access_token"]


def bearer(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


async def make_user(db_session_maker, email, name="Test User"):
    async with db_session_maker() as session:
        user = User(
            email=email,
            full_name=name,
            hashed_password=get_password_hash(PASSWORD),
            role=UserRole.EMPLOYEE,
            is_active=True,
        )
        session.add(user)
        await session.commit()
        await session.refresh(user)
        return user.id


def rich_doc(*paras: str) -> dict:
    return {
        "type": "doc",
        "content": [
            {
                "type": "paragraph",
                "content": [{"type": "text", "text": p}],
            }
            for p in paras
        ],
    }


@pytest.mark.asyncio
async def test_analytics_empty_for_new_user(client, db_session_maker):
    await make_user(db_session_maker, "fresh@example.com")
    tok = await login_token(client, "fresh@example.com")
    resp = await client.get("/api/v1/dashboard/analytics", headers=bearer(tok))
    assert resp.status_code == 200, resp.text
    body = resp.json()
    assert body["total_documents"] == 0
    assert body["total_words"] == 0
    assert body["average_words_per_document"] == 0.0
    assert body["documents_by_type"] == []
    assert len(body["activity_last_14_days"]) == 14
    assert all(d["documents_updated"] == 0 for d in body["activity_last_14_days"])


@pytest.mark.asyncio
async def test_analytics_reflect_persisted_documents(client, db_session_maker):
    await make_user(db_session_maker, "writer@example.com")
    tok = await login_token(client, "writer@example.com")
    h = bearer(tok)

    r1 = await client.post(
        "/api/v1/documents",
        json={
            "title": "Launch Email",
            "document_type": "email",
            "content": rich_doc("Hello brave new world today"),  # 5 words
        },
        headers=h,
    )
    assert r1.status_code == 201, r1.text
    r2 = await client.post(
        "/api/v1/documents",
        json={
            "title": "Quarterly Report",
            "document_type": "report",
            "content": rich_doc("Sales grew steadily this quarter overall"),  # 6 words
        },
        headers=h,
    )
    assert r2.status_code == 201, r2.text

    # One personal template via the templates API.
    rt = await client.post(
        "/api/v1/templates",
        json={
            "title": "My Greeting",
            "category": "general_communication",
            "content": rich_doc("Hi there."),
        },
        headers=h,
    )
    assert rt.status_code == 201, rt.text

    analytics = await client.get("/api/v1/dashboard/analytics", headers=h)
    assert analytics.status_code == 200, analytics.text
    body = analytics.json()
    assert body["total_documents"] == 2
    assert body["total_words"] == 11
    assert body["average_words_per_document"] == 5.5
    assert body["personal_templates"] == 1
    by_type = {row["document_type"]: row for row in body["documents_by_type"]}
    assert by_type["email"] == {"document_type": "email", "count": 1, "words": 5}
    assert by_type["report"] == {"document_type": "report", "count": 1, "words": 6}
    # Both documents were updated today → today's bucket counts 2.
    today = body["activity_last_14_days"][-1]
    assert today["documents_updated"] == 2
    assert sum(d["documents_updated"] for d in body["activity_last_14_days"]) == 2

    # Dashboard summary agrees and lists the recent documents newest-first.
    summary = await client.get("/api/v1/dashboard/summary", headers=h)
    assert summary.status_code == 200
    sbody = summary.json()
    assert sbody["stats"]["total_documents"] == 2
    assert sbody["stats"]["total_words"] == 11
    assert sbody["stats"]["personal_templates"] == 1
    titles = [item["title"] for item in sbody["recent_documents"]]
    assert titles == ["Quarterly Report", "Launch Email"]
    assert sbody["recent_documents"][0]["document_type"] == "report"

    # Archiving is reflected in both endpoints.
    arch = await client.patch(
        f"/api/v1/documents/{r2.json()['id']}",
        json={"is_archived": True},
        headers=h,
    )
    assert arch.status_code == 200, arch.text
    analytics2 = await client.get("/api/v1/dashboard/analytics", headers=h)
    assert analytics2.json()["archived_documents"] == 1


@pytest.mark.asyncio
async def test_analytics_are_owner_scoped(client, db_session_maker):
    await make_user(db_session_maker, "owner@example.com")
    await make_user(db_session_maker, "other@example.com")
    tok_owner = await login_token(client, "owner@example.com")
    tok_other = await login_token(client, "other@example.com")

    created = await client.post(
        "/api/v1/documents",
        json={"title": "Private Doc", "content": rich_doc("Secret words here")},
        headers=bearer(tok_owner),
    )
    assert created.status_code == 201, created.text

    other = await client.get(
        "/api/v1/dashboard/analytics", headers=bearer(tok_other)
    )
    assert other.status_code == 200
    assert other.json()["total_documents"] == 0
    assert other.json()["total_words"] == 0


@pytest.mark.asyncio
async def test_analytics_requires_auth(client):
    assert (await client.get("/api/v1/dashboard/analytics")).status_code == 401


# ------------------------------------------------- organisation-wide (Phase 7)
async def make_org(db_session_maker, name="OrgWide Ltd", slug="orgwide"):
    from app.models.organization import Organization

    async with db_session_maker() as session:
        org = Organization(name=name, slug=slug, is_active=True)
        session.add(org)
        await session.commit()
        await session.refresh(org)
        return org.id


async def make_member(db_session_maker, email, role, organization_id, name):
    async with db_session_maker() as session:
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


@pytest.mark.asyncio
async def test_organization_analytics_admin_aggregates_org_only(
    client, db_session_maker
):
    from app.models.user import UserRole as Role

    org_id = await make_org(db_session_maker)
    other_org_id = await make_org(db_session_maker, name="Other Ltd", slug="other-ltd")
    await make_member(db_session_maker, "boss@orgwide.example", Role.ORG_ADMIN, org_id, "Big Boss")
    await make_member(db_session_maker, "w1@orgwide.example", Role.EMPLOYEE, org_id, "Writer One")
    await make_member(db_session_maker, "w2@orgwide.example", Role.EMPLOYEE, org_id, "Writer Two")
    await make_member(db_session_maker, "outsider@other.example", Role.ORG_ADMIN, other_org_id, "Outsider")

    boss_tok = await login_token(client, "boss@orgwide.example")
    w1_tok = await login_token(client, "w1@orgwide.example")
    outsider_tok = await login_token(client, "outsider@other.example")

    # Writer One: 2 docs (5 + 3 words). Boss: 1 doc (4 words). Outsider: 1 doc in other org.
    for tok, title, words in [
        (w1_tok, "W1 Doc A", "one two three four five"),
        (w1_tok, "W1 Doc B", "one two three"),
        (boss_tok, "Boss Doc", "alpha beta gamma delta"),
        (outsider_tok, "Outsider Doc", "should not appear here at all"),
    ]:
        resp = await client.post(
            "/api/v1/documents",
            json={"title": title, "content": rich_doc(words)},
            headers=bearer(tok),
        )
        assert resp.status_code == 201, resp.text

    resp = await client.get(
        "/api/v1/dashboard/analytics/organization", headers=bearer(boss_tok)
    )
    assert resp.status_code == 200, resp.text
    body = resp.json()
    assert body["organization_id"] == str(org_id)
    assert body["organization_name"] == "OrgWide Ltd"
    assert body["total_users"] == 3
    assert body["active_users"] == 2
    assert body["total_documents"] == 3
    assert body["total_words"] == 12
    by_email = {m["email"]: m for m in body["members"]}
    assert by_email["w1@orgwide.example"]["documents"] == 2
    assert by_email["w1@orgwide.example"]["words"] == 8
    assert by_email["boss@orgwide.example"]["documents"] == 1
    assert by_email["w2@orgwide.example"]["documents"] == 0
    assert "outsider@other.example" not in by_email

    # Employee-level users cannot access organisation-wide analytics.
    denied = await client.get(
        "/api/v1/dashboard/analytics/organization", headers=bearer(w1_tok)
    )
    assert denied.status_code == 403

    # The other org's admin sees only their own organisation.
    other = await client.get(
        "/api/v1/dashboard/analytics/organization", headers=bearer(outsider_tok)
    )
    assert other.status_code == 200
    assert other.json()["total_documents"] == 1
    assert other.json()["organization_name"] == "Other Ltd"


@pytest.mark.asyncio
async def test_organization_analytics_no_org_404_and_unauth(client, db_session_maker):
    await make_user(db_session_maker, "lonely@example.com")
    tok = await login_token(client, "lonely@example.com")
    resp = await client.get(
        "/api/v1/dashboard/analytics/organization", headers=bearer(tok)
    )
    assert resp.status_code == 404
    assert (
        await client.get("/api/v1/dashboard/analytics/organization")
    ).status_code == 401
