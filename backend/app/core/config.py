"""Application configuration loaded from environment / .env.

Centralises every setting the service needs. Secrets (DB URL, JWT secret, AI keys)
are read from the environment and must never be hardcoded or exposed to the client.
"""
from __future__ import annotations

import json
from functools import lru_cache
from typing import Literal

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    # --- Application ---
    PROJECT_NAME: str = "WriteWise"
    API_V1_PREFIX: str = "/api/v1"
    ENVIRONMENT: Literal["development", "staging", "production"] = "development"
    DEBUG: bool = True

    # --- CORS ---
    BACKEND_CORS_ORIGINS: list[str] = [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ]

    # --- Security (JWT access tokens) ---
    SECRET_KEY: str = "change-me-use-a-long-random-string"
    JWT_ALGORITHM: str = "HS256"
    # Short-lived access tokens (Phase 2). Refresh tokens extend the session.
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 15

    # --- Refresh-token sessions (Phase 2) ---
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7        # per-token lifetime (rotated on use)
    SESSION_ABSOLUTE_EXPIRE_DAYS: int = 30     # hard cap for a whole session family

    # --- Password policy & reset (Phase 2) ---
    PASSWORD_MIN_LENGTH: int = 8
    PASSWORD_RESET_TOKEN_EXPIRE_MINUTES: int = 60

    # --- Login lockout (Phase 2) ---
    LOGIN_LOCKOUT_THRESHOLD: int = 5            # consecutive failures before lock
    LOGIN_LOCKOUT_MINUTES: int = 15

    # --- Rate limiting for sensitive auth endpoints (Phase 2, per-process) ---
    AUTH_RATE_LIMIT_ENABLED: bool = True
    LOGIN_RATE_LIMIT_PER_MINUTE: int = 20
    REGISTER_RATE_LIMIT_PER_MINUTE: int = 20
    FORGOT_PASSWORD_RATE_LIMIT_PER_MINUTE: int = 10
    RESET_PASSWORD_RATE_LIMIT_PER_MINUTE: int = 20
    REFRESH_RATE_LIMIT_PER_MINUTE: int = 60

    # --- Cookies (Phase 2) ---
    # None → Secure flag only in production (local http dev stays usable).
    COOKIE_SECURE: bool | None = None
    COOKIE_SAMESITE: str = "lax"
    REFRESH_COOKIE_NAME: str = "ww_refresh_token"
    CSRF_COOKIE_NAME: str = "ww_csrf_token"
    CSRF_HEADER_NAME: str = "X-CSRF-Token"

    # --- Email delivery (Phase 2) ---
    # "console" = development-only (logs the email; never in production).
    # "smtp" = real SMTP using the settings below.
    EMAIL_BACKEND: str = "console"
    SMTP_HOST: str = ""
    SMTP_PORT: int = 587
    SMTP_USERNAME: str = ""
    SMTP_PASSWORD: str = ""
    SMTP_FROM_EMAIL: str = "no-reply@writewise.local"
    SMTP_FROM_NAME: str = "WriteWise"
    SMTP_USE_TLS: bool = True

    # --- Database ---
    # Production uses PostgreSQL + asyncpg. Tests fall back to SQLite (see tests).
    DATABASE_URL: str = "postgresql+asyncpg://writewise:writewise@localhost:5432/writewise"

    # --- AI Writing Assistant (Phase 4) ---
    # Real AI uses any OpenAI-compatible chat-completions API. Provide a key
    # via AI_API_KEY or the pre-existing OPENAI_API_KEY (AI_API_KEY wins).
    AI_API_KEY: str = ""
    OPENAI_API_KEY: str = ""
    AI_BASE_URL: str = "https://api.openai.com/v1"
    AI_MODEL: str = "gpt-4o-mini"
    AI_TIMEOUT_SECONDS: float = 30.0
    AI_MAX_INPUT_CHARS: int = 8000
    AI_RATE_LIMIT_PER_MINUTE: int = 20
    # Development-only deterministic mock used when no key is configured so
    # the UI can be exercised locally. Hard-disabled in production (asking
    # for AI without credentials then returns 503 — see services/ai.py).
    AI_MOCK_ENABLED: bool = True
    LANGUAGETOOL_URL: str = "http://localhost:8010/v2"

    @property
    def ai_api_key(self) -> str:
        """Effective AI provider key (never serialised, never logged)."""
        return self.AI_API_KEY or self.OPENAI_API_KEY

    # --- Payments (wired in Phase 10) ---
    RAZORPAY_KEY_ID: str = ""
    RAZORPAY_KEY_SECRET: str = ""

    # --- Frontend ---
    FRONTEND_URL: str = "http://localhost:5173"

    @field_validator("DATABASE_URL", mode="after")
    @classmethod
    def _normalize_database_url(cls, v: object) -> object:
        """Accept Neon/provider-style postgres URLs in any common form.

        Providers hand out ``postgresql://…?sslmode=require&channel_binding=require``;
        the async app needs ``postgresql+asyncpg://…?ssl=require`` (asyncpg does
        not understand ``sslmode``/``channel_binding``). Normalising here makes
        deploys robust to whichever form was pasted into the host dashboard.
        Non-Postgres URLs (e.g. sqlite in tests) pass through unchanged.
        """
        if not isinstance(v, str):
            return v
        if v.startswith(("postgres://", "postgresql://", "postgresql+asyncpg://")):
            from urllib.parse import parse_qsl, urlencode, urlunparse, urlparse

            p = urlparse(v)
            q = [
                ("ssl" if k == "sslmode" else k, val)
                for k, val in parse_qsl(p.query)
                if k != "channel_binding"
            ]
            return urlunparse(
                ("postgresql+asyncpg", p.netloc, p.path, p.params, urlencode(q), p.fragment)
            )
        return v

    @field_validator("BACKEND_CORS_ORIGINS", mode="before")
    @classmethod
    def _assemble_cors(cls, v: object) -> object:
        """Accept a JSON list or a comma-separated string from the environment."""
        if isinstance(v, str):
            if v.startswith("["):
                return json.loads(v)
            return [item.strip() for item in v.split(",") if item.strip()]
        return v

    @property
    def is_production(self) -> bool:
        return self.ENVIRONMENT == "production"

    @property
    def cors_origins(self) -> list[str]:
        """Convenience alias for BACKEND_CORS_ORIGINS."""
        return self.BACKEND_CORS_ORIGINS

    @property
    def cookie_secure(self) -> bool:
        """Whether cookies get the Secure flag (auto = production only)."""
        if self.COOKIE_SECURE is not None:
            return self.COOKIE_SECURE
        return self.is_production


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
