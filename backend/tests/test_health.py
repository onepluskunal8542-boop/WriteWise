"""Phase 1 tests: API smoke tests + model-layer validation.

The model test uses an in-memory SQLite database so we validate the SQLAlchemy
models compile and persist correctly WITHOUT requiring a live PostgreSQL server.
"""
from __future__ import annotations

import uuid

import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from app.main import app
from app.models.base import Base
from app.models.organization import Organization
from app.models.user import User, UserRole


@pytest.mark.asyncio
async def test_root_meta():
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        resp = await client.get("/")
        assert resp.status_code == 200
        body = resp.json()
        assert body["name"] == "WriteWise API"
        assert body["phase"] == 1


@pytest.mark.asyncio
async def test_health_ok():
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        resp = await client.get("/api/v1/health")
        assert resp.status_code == 200
        assert resp.json()["status"] == "ok"


@pytest.mark.asyncio
async def test_health_db_graceful():
    """/health/db must not 500 even without a database; it returns ok or error."""
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        resp = await client.get("/api/v1/health/db")
        assert resp.status_code == 200
        assert resp.json()["status"] in {"ok", "error"}


@pytest_asyncio.fixture
async def sqlite_session():
    engine = create_async_engine("sqlite+aiosqlite:///:memory:")
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    maker = async_sessionmaker(engine, expire_on_commit=False)
    async with maker() as session:
        yield session
    await engine.dispose()


@pytest.mark.asyncio
async def test_models_persist(sqlite_session):
    org = Organization(name="Acme Corp", slug="acme")
    sqlite_session.add(org)
    await sqlite_session.flush()

    user = User(
        organization_id=org.id,
        email="jane@acme.com",
        full_name="Jane Doe",
        hashed_password="hashed",
        role=UserRole.ORG_ADMIN,
    )
    sqlite_session.add(user)
    await sqlite_session.commit()
    await sqlite_session.refresh(user)

    assert isinstance(user.id, uuid.UUID)
    assert user.organization_id == org.id
    assert user.role == UserRole.ORG_ADMIN
    assert org.created_at is not None
