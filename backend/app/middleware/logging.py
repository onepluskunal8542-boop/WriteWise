"""Request logging middleware (observability readiness)."""
from __future__ import annotations

import logging
import time

from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request

from app.core.config import settings

logger = logging.getLogger("writewise.request")


class LoggingMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        start = time.perf_counter()
        response = await call_next(request)
        # CHIPS: when cookies are SameSite=None + Secure (e.g. the Arena
        # preview iframe is a cross-site embed), browsers may block plain
        # third-party cookies; Partitioned cookies are allowed. Applied here
        # on the final response because FastAPI's temp-response header merge
        # drops raw suffixes added inside endpoints.
        if settings.COOKIE_SAMESITE.lower() == "none" and settings.cookie_secure:
            response.raw_headers = [
                (
                    k,
                    v + b"; Partitioned"
                    if k.lower() == b"set-cookie" and b"Partitioned" not in v
                    else v,
                )
                for k, v in response.raw_headers
            ]
        elapsed_ms = (time.perf_counter() - start) * 1000
        logger.info(
            "%s %s -> %d (%.1fms)",
            request.method,
            request.url.path,
            response.status_code,
            elapsed_ms,
        )
        return response
