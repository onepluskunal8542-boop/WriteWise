"""Lightweight per-process rate limiting for sensitive auth endpoints.

Sliding-window counters keyed by client IP + limit name. This is deliberately
dependency-free (Phase 2 scope): it protects a single-process deployment and
local development. For multi-instance production deployments, swap the store
for Redis (the `check` call sites and settings stay the same) — noted as a
known limitation in the implementation record.

Limits are configurable via settings (`*_RATE_LIMIT_PER_MINUTE`) and can be
disabled wholesale with `AUTH_RATE_LIMIT_ENABLED=false` (used by the test
suite to keep tests deterministic).
"""
from __future__ import annotations

import time
from collections import defaultdict, deque

from fastapi import HTTPException, Request

from app.core.config import settings


class RateLimiter:
    def __init__(self) -> None:
        self._hits: dict[str, deque[float]] = defaultdict(deque)

    def check(self, key: str, limit: int, window_seconds: int = 60) -> None:
        if not settings.AUTH_RATE_LIMIT_ENABLED or limit <= 0:
            return
        now = time.monotonic()
        hits = self._hits[key]
        cutoff = now - window_seconds
        while hits and hits[0] <= cutoff:
            hits.popleft()
        if len(hits) >= limit:
            raise HTTPException(
                status_code=429,
                detail="Too many attempts. Please wait a moment and try again.",
            )
        hits.append(now)

    def reset(self) -> None:
        self._hits.clear()


limiter = RateLimiter()


def client_ip(request: Request) -> str:
    """Best-effort client IP. Behind a proxy, configure the proxy to set
    X-Forwarded-For and extend this helper (documented limitation)."""
    if request.client and request.client.host:
        return request.client.host
    return "unknown"


def rate_limit(limit_setting: str, window_seconds: int = 60):
    """FastAPI dependency factory: `Depends(rate_limit("LOGIN_RATE_LIMIT_PER_MINUTE"))`."""

    async def _dependency(request: Request) -> None:
        limit = int(getattr(settings, limit_setting, 0) or 0)
        limiter.check(f"{limit_setting}:{client_ip(request)}", limit, window_seconds)

    return _dependency


def reset_rate_limits() -> None:
    """Test helper: clear all counters."""
    limiter.reset()
