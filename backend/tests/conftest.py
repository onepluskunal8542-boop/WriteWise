"""Shared test fixtures.

Auth tests run against a real (dependency-overridden) SQLite database via the
actual FastAPI app — no mocking of the auth logic. Rate limiting is disabled
for determinism (its behaviour is covered by dedicated unit-style checks via
settings where needed); production defaults stay enabled.
"""
from __future__ import annotations

import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine
from sqlalchemy.pool import StaticPool

import app.models  # noqa: F401  (registers all tables on Base.metadata)
from app.core.config import settings
from app.core.database import get_db
from app.core.rate_limit import reset_rate_limits
from app.main import app
from app.models.base import Base


@pytest_asyncio.fixture
async def db_session_maker():
    """Fresh in-memory database per test (shared single connection)."""
    engine = create_async_engine(
        "sqlite+aiosqlite://",
        poolclass=StaticPool,
        connect_args={"check_same_thread": False},
    )
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    maker = async_sessionmaker(engine, expire_on_commit=False)
    yield maker
    await engine.dispose()


@pytest_asyncio.fixture
async def client(db_session_maker):
    """HTTP client with get_db overridden to the test database."""

    async def override_get_db():
        async with db_session_maker() as session:
            try:
                yield session
            except Exception:
                await session.rollback()
                raise

    app.dependency_overrides[get_db] = override_get_db
    previous = settings.AUTH_RATE_LIMIT_ENABLED
    settings.AUTH_RATE_LIMIT_ENABLED = False
    reset_rate_limits()
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        yield ac
    settings.AUTH_RATE_LIMIT_ENABLED = previous
    reset_rate_limits()
    app.dependency_overrides.pop(get_db, None)
