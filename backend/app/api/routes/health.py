"""Health-check endpoints.

`/health` is always safe to call (no DB). `/health/db` probes the database
connection and degrades gracefully if the DB is unreachable (status=error rather
than a 500), which is what uptime checks and orchestrators expect.
"""
from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db

router = APIRouter(tags=["health"])


@router.get("/health")
async def health() -> dict:
    return {"status": "ok", "service": "writewise-api", "version": "0.1.0"}


@router.get("/health/db")
async def health_db(db: AsyncSession = Depends(get_db)) -> dict:
    try:
        await db.execute(text("SELECT 1"))
        return {"status": "ok", "database": "reachable"}
    except Exception as exc:  # pragma: no cover - depends on live DB
        return {"status": "error", "database": "unreachable", "detail": str(exc)}
