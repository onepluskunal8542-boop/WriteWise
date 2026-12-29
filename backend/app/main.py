"""FastAPI application factory and entrypoint.

Phase 1 set up CORS, request logging and the meta/health routers. Phase 2 adds
the authentication router (`/api/v1/auth/*`: register, login, logout, refresh,
me, password reset). Later phases mount their routers here the same way.
"""
from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import (
    admin,
    ai,
    auth,
    dashboard,
    documents,
    health,
    organization,
    root,
    templates,
)
from app.core.config import settings
from app.core.logging import configure_logging, get_logger
from app.middleware.logging import LoggingMiddleware

logger = get_logger("bootstrap")


@asynccontextmanager
async def lifespan(app: FastAPI):
    configure_logging()
    logger.info("WriteWise API starting up")
    # Future phases: run Alembic migrations / warm caches here.
    yield
    logger.info("WriteWise API shutting down")


def create_app() -> FastAPI:
    app = FastAPI(
        title=settings.PROJECT_NAME,
        version="0.1.0",
        description="AI-powered, multi-tenant B2B SaaS organisational writing & "
        "communication platform.",
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.BACKEND_CORS_ORIGINS,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )
    app.add_middleware(LoggingMiddleware)

    app.include_router(root.router)
    app.include_router(health.router, prefix=settings.API_V1_PREFIX)
    app.include_router(auth.router, prefix=settings.API_V1_PREFIX)
    app.include_router(dashboard.router, prefix=settings.API_V1_PREFIX)
    app.include_router(admin.router, prefix=settings.API_V1_PREFIX)
    app.include_router(ai.router, prefix=settings.API_V1_PREFIX)
    app.include_router(documents.router, prefix=settings.API_V1_PREFIX)
    app.include_router(templates.router, prefix=settings.API_V1_PREFIX)
    app.include_router(organization.router, prefix=settings.API_V1_PREFIX)

    return app


app = create_app()
