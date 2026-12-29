"""Phase 2 authentication tests.

Covers the 18 scenarios required by the Phase 2 prompt, plus lockout, CSRF,
inactive-account, expired-access-token and hash-leak checks. Each test gets a
fresh database (see conftest) and talks to the real app over HTTP.
"""
from __future__ import annotations

from datetime import datetime, timedelta, timezone

import pytest
from sqlalchemy import select

from app.core.config import settings
from app.core.security import create_access_token, get_password_hash
from app.models.session import PasswordResetToken
from app.models.user import User

PASSWORD = "Passw0rd1"
NEW_PASSWORD = "NewPassw0rd2"


# --------------------------------------------------------------------- helpers
def cookies_from(resp) -> dict[str, str]:
    out: dict[str, str] = {}
    for header in resp.headers.get_list("set-cookie"):
        pair = header.split(";")[0]
        key, _, value = pair.partition("=")
        out[key.strip()] = value.strip()
    return out


def cookie_headers(cookies: dict[str, str]) -> dict[str, str]:
    """Mirror what the browser sends: cookies + CSRF header echo."""
    headers = {
        "Cookie": "; ".join(f"{k}={v}" for k, v in cookies.items() if v),
    }
    if cookies.get("ww_csrf_token"):
        headers["X-CSRF-Token"] = cookies["ww_csrf_token"]
    return headers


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


async def login_user(client, email="jane@example.com", password=PASSWORD, remember_me=False):
    return await client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": password, "remember_me": remember_me},
    )


# ----------------------------------------------------------------- registration
@pytest.mark.asyncio
async def test_register_success(client, db_session_maker):
    resp = await register_user(client)
    assert resp.status_code == 201
    body = resp.json()
    assert body["user"]["email"] == "jane@example.com"
    assert body["user"]["role"] == "employee"
    assert body["user"]["organization_id"] is None
    assert body["access_token"] and body["token_type"] == "bearer"
    assert body["expires_in"] == settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60
    # No password material in the response.
    assert "hashed_password" not in resp.text
    assert PASSWORD not in resp.text
    # Session cookies issued.
    cookies = cookies_from(resp)
    assert cookies.get("ww_refresh_token")
    assert cookies.get("ww_csrf_token")
    # Persisted with a bcrypt hash, never plaintext.
    async with db_session_maker() as session:
        user = (await session.execute(select(User))).scalars().first()
    assert user is not None
    assert user.hashed_password != PASSWORD
    assert user.hashed_password.startswith("$2")


@pytest.mark.asyncio
async def test_register_duplicate_rejected(client):
    first = await register_user(client, email="Jane@Example.COM")
    assert first.status_code == 201
    assert first.json()["user"]["email"] == "jane@example.com"  # normalized
    second = await register_user(client, email="jane@example.com")
    assert second.status_code == 409


@pytest.mark.asyncio
async def test_register_invalid_email(client):
    resp = await register_user(client, email="not-an-email")
    assert resp.status_code == 422


@pytest.mark.asyncio
@pytest.mark.parametrize("weak", ["short1", "onlyletters", "12345678"])
async def test_register_weak_password_rejected(client, weak):
    resp = await register_user(client, password=weak)
    assert resp.status_code == 422


@pytest.mark.asyncio
async def test_register_password_mismatch_and_terms(client):
    resp = await client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Jane Doe",
            "email": "jane@example.com",
            "password": PASSWORD,
            "confirm_password": "Different1",
            "accept_terms": True,
        },
    )
    assert resp.status_code == 422

    resp = await client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Jane Doe",
            "email": "jane@example.com",
            "password": PASSWORD,
            "confirm_password": PASSWORD,
            "accept_terms": False,
        },
    )
    assert resp.status_code == 422


# ----------------------------------------------------------------------- login
@pytest.mark.asyncio
async def test_login_success(client):
    await register_user(client)
    resp = await login_user(client)
    assert resp.status_code == 200
    assert resp.json()["access_token"]
    assert cookies_from(resp).get("ww_refresh_token")


@pytest.mark.asyncio
async def test_login_wrong_password_rejected(client):
    await register_user(client)
    resp = await login_user(client, password="WrongPass1")
    assert resp.status_code == 401
    assert resp.json()["detail"] == "Invalid email or password."


@pytest.mark.asyncio
async def test_login_unknown_user_same_generic_error(client):
    resp = await login_user(client, email="ghost@example.com")
    assert resp.status_code == 401
    assert resp.json()["detail"] == "Invalid email or password."


@pytest.mark.asyncio
async def test_login_inactive_account_rejected(client, db_session_maker):
    async with db_session_maker() as session:
        session.add(
            User(
                email="inactive@example.com",
                full_name="Inactive User",
                hashed_password=get_password_hash(PASSWORD),
                is_active=False,
            )
        )
        await session.commit()
    resp = await login_user(client, email="inactive@example.com")
    assert resp.status_code == 401
    assert resp.json()["detail"] == "Invalid email or password."


@pytest.mark.asyncio
async def test_login_lockout_after_repeated_failures(client):
    await register_user(client)
    for _ in range(settings.LOGIN_LOCKOUT_THRESHOLD):
        resp = await login_user(client, password="WrongPass1")
        assert resp.status_code == 401
    # Even the correct password is refused while locked.
    resp = await login_user(client)
    assert resp.status_code == 401


# ------------------------------------------------------------------ /auth/me
@pytest.mark.asyncio
async def test_me_authenticated(client):
    reg = await register_user(client)
    token = reg.json()["access_token"]
    resp = await client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert resp.status_code == 200
    assert resp.json()["email"] == "jane@example.com"
    assert "hashed_password" not in resp.text


@pytest.mark.asyncio
async def test_me_unauthenticated(client):
    assert (await client.get("/api/v1/auth/me")).status_code == 401
    resp = await client.get(
        "/api/v1/auth/me", headers={"Authorization": "Bearer not-a-token"}
    )
    assert resp.status_code == 401


@pytest.mark.asyncio
async def test_me_expired_access_token(client):
    token = create_access_token(
        "00000000-0000-0000-0000-000000000001",
        expires_minutes=-1,
        extra_claims={"type": "access", "sid": "00000000-0000-0000-0000-000000000002"},
    )
    resp = await client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert resp.status_code == 401


# -------------------------------------------------------------- logout/refresh
@pytest.mark.asyncio
async def test_logout_invalidates_session(client):
    await register_user(client)
    login = await login_user(client)
    cookies = cookies_from(login)
    token = login.json()["access_token"]

    out = await client.post(
        "/api/v1/auth/logout",
        headers={**cookie_headers(cookies), "Authorization": f"Bearer {token}"},
    )
    assert out.status_code == 204

    # Refresh with the pre-logout cookie now fails, and /me fails too.
    refresh = await client.post("/api/v1/auth/refresh", headers=cookie_headers(cookies))
    assert refresh.status_code == 401
    me = await client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me.status_code == 401


@pytest.mark.asyncio
async def test_logout_when_session_already_expired(client):
    resp = await client.post("/api/v1/auth/logout")
    assert resp.status_code == 204


@pytest.mark.asyncio
async def test_refresh_rotation(client):
    await register_user(client)
    login = await login_user(client)
    c1 = cookies_from(login)

    r1 = await client.post("/api/v1/auth/refresh", headers=cookie_headers(c1))
    assert r1.status_code == 200
    assert r1.json()["access_token"]
    c2 = cookies_from(r1)
    assert c2["ww_refresh_token"] != c1["ww_refresh_token"]  # rotated
    assert c2["ww_csrf_token"] != c1["ww_csrf_token"]

    r2 = await client.post("/api/v1/auth/refresh", headers=cookie_headers(c2))
    assert r2.status_code == 200


@pytest.mark.asyncio
async def test_refresh_reuse_detection_revokes_family(client):
    await register_user(client)
    login = await login_user(client)
    c1 = cookies_from(login)

    r1 = await client.post("/api/v1/auth/refresh", headers=cookie_headers(c1))
    assert r1.status_code == 200
    c2 = cookies_from(r1)

    # Replaying the rotated-out token is treated as theft...
    replay = await client.post("/api/v1/auth/refresh", headers=cookie_headers(c1))
    assert replay.status_code == 401

    # ...and the whole session family is revoked, including the newest token.
    newest = await client.post("/api/v1/auth/refresh", headers=cookie_headers(c2))
    assert newest.status_code == 401


@pytest.mark.asyncio
async def test_refresh_revoked_token_rejected(client):
    await register_user(client)
    login = await login_user(client)
    cookies = cookies_from(login)
    # Revoke by logging out, then try to refresh with the old cookie.
    await client.post(
        "/api/v1/auth/logout",
        headers={
            **cookie_headers(cookies),
            "Authorization": f"Bearer {login.json()['access_token']}",
        },
    )
    resp = await client.post("/api/v1/auth/refresh", headers=cookie_headers(cookies))
    assert resp.status_code == 401


@pytest.mark.asyncio
async def test_refresh_without_csrf_rejected(client):
    await register_user(client)
    login = await login_user(client)
    cookies = cookies_from(login)
    resp = await client.post(
        "/api/v1/auth/refresh",
        headers={"Cookie": f"ww_refresh_token={cookies['ww_refresh_token']}"},
    )
    assert resp.status_code == 403


# ------------------------------------------------------------- password reset
@pytest.mark.asyncio
async def test_forgot_password_generic_response(client, monkeypatch):
    await register_user(client)
    monkeypatch.setattr(settings, "DEBUG", False)  # no dev token leakage

    known = await client.post(
        "/api/v1/auth/forgot-password", json={"email": "jane@example.com"}
    )
    unknown = await client.post(
        "/api/v1/auth/forgot-password", json={"email": "ghost@example.com"}
    )
    assert known.status_code == 200
    assert unknown.status_code == 200
    assert known.json()["message"] == unknown.json()["message"]
    assert "dev_reset_token" not in known.json()
    assert "dev_reset_token" not in unknown.json()


@pytest.mark.asyncio
async def test_forgot_password_dev_token_only_in_development(client, monkeypatch):
    await register_user(client)
    monkeypatch.setattr(settings, "ENVIRONMENT", "production")
    resp = await client.post(
        "/api/v1/auth/forgot-password", json={"email": "jane@example.com"}
    )
    assert resp.status_code == 200
    assert "dev_reset_token" not in resp.json()


@pytest.mark.asyncio
async def test_password_reset_full_flow(client):
    await register_user(client)
    forgot = await client.post(
        "/api/v1/auth/forgot-password", json={"email": "jane@example.com"}
    )
    assert forgot.status_code == 200
    # Development (default test settings): dev mechanism exposes the token.
    token = forgot.json()["dev_reset_token"]

    reset = await client.post(
        "/api/v1/auth/reset-password",
        json={"token": token, "new_password": NEW_PASSWORD, "confirm_password": NEW_PASSWORD},
    )
    assert reset.status_code == 200

    old_login = await login_user(client)
    assert old_login.status_code == 401
    new_login = await login_user(client, password=NEW_PASSWORD)
    assert new_login.status_code == 200


@pytest.mark.asyncio
async def test_password_reset_expired_token_rejected(client, db_session_maker):
    await register_user(client)
    forgot = await client.post(
        "/api/v1/auth/forgot-password", json={"email": "jane@example.com"}
    )
    token = forgot.json()["dev_reset_token"]

    async with db_session_maker() as session:
        row = (await session.execute(select(PasswordResetToken))).scalars().first()
        row.expires_at = datetime.now(timezone.utc) - timedelta(minutes=1)
        await session.commit()

    resp = await client.post(
        "/api/v1/auth/reset-password",
        json={"token": token, "new_password": NEW_PASSWORD, "confirm_password": NEW_PASSWORD},
    )
    assert resp.status_code == 400


@pytest.mark.asyncio
async def test_password_reset_token_reuse_rejected(client):
    await register_user(client)
    forgot = await client.post(
        "/api/v1/auth/forgot-password", json={"email": "jane@example.com"}
    )
    token = forgot.json()["dev_reset_token"]

    first = await client.post(
        "/api/v1/auth/reset-password",
        json={"token": token, "new_password": NEW_PASSWORD, "confirm_password": NEW_PASSWORD},
    )
    assert first.status_code == 200

    second = await client.post(
        "/api/v1/auth/reset-password",
        json={"token": token, "new_password": "AnotherPass3", "confirm_password": "AnotherPass3"},
    )
    assert second.status_code == 400


@pytest.mark.asyncio
async def test_password_reset_revokes_existing_sessions(client):
    reg = await register_user(client)
    access_before = reg.json()["access_token"]
    cookies_before = cookies_from(reg)

    forgot = await client.post(
        "/api/v1/auth/forgot-password", json={"email": "jane@example.com"}
    )
    token = forgot.json()["dev_reset_token"]
    reset = await client.post(
        "/api/v1/auth/reset-password",
        json={"token": token, "new_password": NEW_PASSWORD, "confirm_password": NEW_PASSWORD},
    )
    assert reset.status_code == 200

    # Pre-reset refresh cookie and access token are both dead.
    refresh = await client.post(
        "/api/v1/auth/refresh", headers=cookie_headers(cookies_before)
    )
    assert refresh.status_code == 401
    me = await client.get(
        "/api/v1/auth/me", headers={"Authorization": f"Bearer {access_before}"}
    )
    assert me.status_code == 401
