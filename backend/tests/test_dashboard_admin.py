"""Phase 3 tests: dashboard summary, practical roles, admin user management.

Covers the Phase 3 prompt's verification list: employee dashboard access,
admin-only APIs (backend-enforced), correct identity in summaries, real DB
user lists, persisting role/profile/status changes and the safety guards
(self-change, Super Admin protection).
"""
from __future__ import annotations

import uuid

import pytest
from sqlalchemy import select

from app.core.security import get_password_hash
from app.models.user import User, UserRole

PASSWORD = "Passw0rd1"


async def register_user(client, email="jane@example.com", password=PASSWORD, name="Jane Doe"):
    return await client.post(
        "/api/v1/auth/register",
        json={
            "full_name": name,
            "email": email,
            "password": password,
            "confirm_password": password,
            "accept_terms": True,
        },
    )


async def login_token(client, email, password=PASSWORD) -> str:
    resp = await client.post(
        "/api/v1/auth/login", json={"email": email, "password": password}
    )
    assert resp.status_code == 200, resp.text
    return resp.json()["access_token"]


def bearer(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


async def make_user(client_db_maker, email, role=UserRole.EMPLOYEE, name="Test User"):
    async with client_db_maker() as session:
        user = User(
            email=email,
            full_name=name,
            hashed_password=get_password_hash(PASSWORD),
            role=role,
            is_active=True,
        )
        session.add(user)
        await session.commit()
        await session.refresh(user)
        return user.id


# ------------------------------------------------------------------- dashboard
@pytest.mark.asyncio
async def test_dashboard_summary_employee(client):
    reg = await register_user(client)
    token = reg.json()["access_token"]
    resp = await client.get("/api/v1/dashboard/summary", headers=bearer(token))
    assert resp.status_code == 200
    body = resp.json()
    assert body["user"]["email"] == "jane@example.com"
    assert body["user"]["role"] == "employee"
    assert body["user"]["practical_role"] == "employee"
    assert body["user"]["is_admin"] is False
    # Metrics are genuine persisted aggregates: a brand-new user has none.
    assert body["stats"]["total_documents"] == 0
    assert body["stats"]["total_words"] == 0
    assert body["stats"]["archived_documents"] == 0
    assert body["stats"]["personal_templates"] == 0
    assert body["recent_documents"] == []


@pytest.mark.asyncio
async def test_dashboard_summary_admin_practical_role(client, db_session_maker):
    await make_user(db_session_maker, "boss@example.com", role=UserRole.ORG_ADMIN)
    token = await login_token(client, "boss@example.com")
    resp = await client.get("/api/v1/dashboard/summary", headers=bearer(token))
    assert resp.status_code == 200
    body = resp.json()
    assert body["user"]["role"] == "org_admin"
    assert body["user"]["practical_role"] == "admin"
    assert body["user"]["is_admin"] is True


@pytest.mark.asyncio
async def test_dashboard_requires_auth(client):
    resp = await client.get("/api/v1/dashboard/summary")
    assert resp.status_code == 401


@pytest.mark.asyncio
async def test_manager_maps_to_employee_level(client, db_session_maker):
    await make_user(db_session_maker, "mgr@example.com", role=UserRole.MANAGER)
    token = await login_token(client, "mgr@example.com")
    resp = await client.get("/api/v1/dashboard/summary", headers=bearer(token))
    assert resp.status_code == 200
    assert resp.json()["user"]["role"] == "manager"          # stored role preserved
    assert resp.json()["user"]["practical_role"] == "employee"
    assert resp.json()["user"]["is_admin"] is False


# ------------------------------------------------------------------ admin list
@pytest.mark.asyncio
async def test_admin_user_list_uses_real_records(client, db_session_maker):
    admin_id = await make_user(
        db_session_maker, "admin@example.com", role=UserRole.ORG_ADMIN, name="Admin One"
    )
    await register_user(client, email="worker@example.com", name="Worker Bee")
    token = await login_token(client, "admin@example.com")

    resp = await client.get("/api/v1/admin/users", headers=bearer(token))
    assert resp.status_code == 200
    emails = {u["email"] for u in resp.json()}
    assert {"admin@example.com", "worker@example.com"} <= emails
    assert "hashed_password" not in resp.text
    admin_row = next(u for u in resp.json() if u["id"] == str(admin_id))
    assert admin_row["practical_role"] == "admin"


@pytest.mark.asyncio
async def test_employee_cannot_access_admin_apis(client, db_session_maker):
    target_id = await make_user(db_session_maker, "victim@example.com")
    reg = await register_user(client)
    token = reg.json()["access_token"]

    assert (await client.get("/api/v1/admin/users", headers=bearer(token))).status_code == 403
    resp = await client.patch(
        f"/api/v1/admin/users/{target_id}/role",
        json={"role": "admin"},
        headers=bearer(token),
    )
    assert resp.status_code == 403
    resp = await client.patch(
        f"/api/v1/admin/users/{target_id}/status",
        json={"is_active": False},
        headers=bearer(token),
    )
    assert resp.status_code == 403


@pytest.mark.asyncio
async def test_admin_search_users(client, db_session_maker):
    await make_user(db_session_maker, "admin@example.com", role=UserRole.ORG_ADMIN)
    await make_user(db_session_maker, "alice@example.com", name="Alice Anders")
    await make_user(db_session_maker, "bob@example.com", name="Bob Barker")
    token = await login_token(client, "admin@example.com")

    resp = await client.get(
        "/api/v1/admin/users?search=alice", headers=bearer(token)
    )
    assert resp.status_code == 200
    emails = [u["email"] for u in resp.json()]
    assert emails == ["alice@example.com"]


# ------------------------------------------------------------- role management
@pytest.mark.asyncio
async def test_role_change_persists_and_promotes(client, db_session_maker):
    await make_user(db_session_maker, "admin@example.com", role=UserRole.ORG_ADMIN)
    emp_id = await make_user(db_session_maker, "worker@example.com")
    token = await login_token(client, "admin@example.com")

    resp = await client.patch(
        f"/api/v1/admin/users/{emp_id}/role",
        json={"role": "admin"},
        headers=bearer(token),
    )
    assert resp.status_code == 200
    assert resp.json()["role"] == "org_admin"
    assert resp.json()["practical_role"] == "admin"

    async with db_session_maker() as session:
        stored = await session.get(User, emp_id)
        assert stored.role == UserRole.ORG_ADMIN

    # The promoted user can now pass the admin gate.
    promoted_token = await login_token(client, "worker@example.com")
    resp = await client.get("/api/v1/admin/users", headers=bearer(promoted_token))
    assert resp.status_code == 200


@pytest.mark.asyncio
async def test_admin_cannot_change_own_role(client, db_session_maker):
    admin_id = await make_user(
        db_session_maker, "admin@example.com", role=UserRole.ORG_ADMIN
    )
    token = await login_token(client, "admin@example.com")
    resp = await client.patch(
        f"/api/v1/admin/users/{admin_id}/role",
        json={"role": "employee"},
        headers=bearer(token),
    )
    assert resp.status_code == 400


@pytest.mark.asyncio
async def test_super_admin_account_protected(client, db_session_maker):
    await make_user(db_session_maker, "admin@example.com", role=UserRole.ORG_ADMIN)
    root_id = await make_user(
        db_session_maker, "root@example.com", role=UserRole.SUPER_ADMIN
    )
    token = await login_token(client, "admin@example.com")

    resp = await client.patch(
        f"/api/v1/admin/users/{root_id}/role",
        json={"role": "employee"},
        headers=bearer(token),
    )
    assert resp.status_code == 400
    resp = await client.patch(
        f"/api/v1/admin/users/{root_id}/status",
        json={"is_active": False},
        headers=bearer(token),
    )
    assert resp.status_code == 400


@pytest.mark.asyncio
async def test_status_toggle_blocks_and_restores_login(client, db_session_maker):
    admin_id = await make_user(
        db_session_maker, "admin@example.com", role=UserRole.ORG_ADMIN
    )
    emp_id = await make_user(db_session_maker, "worker@example.com")
    token = await login_token(client, "admin@example.com")

    # Cannot deactivate yourself.
    resp = await client.patch(
        f"/api/v1/admin/users/{admin_id}/status",
        json={"is_active": False},
        headers=bearer(token),
    )
    assert resp.status_code == 400

    resp = await client.patch(
        f"/api/v1/admin/users/{emp_id}/status",
        json={"is_active": False},
        headers=bearer(token),
    )
    assert resp.status_code == 200
    assert resp.json()["is_active"] is False

    blocked = await client.post(
        "/api/v1/auth/login",
        json={"email": "worker@example.com", "password": PASSWORD},
    )
    assert blocked.status_code == 401

    resp = await client.patch(
        f"/api/v1/admin/users/{emp_id}/status",
        json={"is_active": True},
        headers=bearer(token),
    )
    assert resp.status_code == 200
    restored = await login_token(client, "worker@example.com")
    assert restored


@pytest.mark.asyncio
async def test_admin_unknown_user_404(client, db_session_maker):
    await make_user(db_session_maker, "admin@example.com", role=UserRole.ORG_ADMIN)
    token = await login_token(client, "admin@example.com")
    resp = await client.patch(
        f"/api/v1/admin/users/{uuid.uuid4()}/role",
        json={"role": "admin"},
        headers=bearer(token),
    )
    assert resp.status_code == 404


# --------------------------------------------------------------------- profile
@pytest.mark.asyncio
async def test_profile_update_persists(client):
    reg = await register_user(client, name="Jane Doe")
    token = reg.json()["access_token"]

    resp = await client.patch(
        "/api/v1/auth/me", json={"full_name": "Jane Q. Doe"}, headers=bearer(token)
    )
    assert resp.status_code == 200
    assert resp.json()["full_name"] == "Jane Q. Doe"

    me = await client.get("/api/v1/auth/me", headers=bearer(token))
    assert me.json()["full_name"] == "Jane Q. Doe"


@pytest.mark.asyncio
async def test_profile_update_validation(client):
    reg = await register_user(client)
    token = reg.json()["access_token"]
    resp = await client.patch(
        "/api/v1/auth/me", json={"full_name": " x "}, headers=bearer(token)
    )
    assert resp.status_code == 422
    resp = await client.patch(
        "/api/v1/auth/me", json={"full_name": ""}, headers=bearer(token)
    )
    assert resp.status_code == 422
