"""AI Writing Assistant endpoints (Phase 4).

`POST /ai/assist` runs one validated writing operation through the
configured provider (real OpenAI-compatible API, or the labelled
development mock). `GET /ai/status` reports which mode is active without
exposing any credentials. Provider internals are never leaked: failures
map to generic 502/503/504 responses.
"""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException

from app.api.deps import get_current_user
from app.core.config import settings
from app.core.rate_limit import limiter
from app.models.user import User
from app.schemas.ai import AiAssistRequest, AiAssistResponse, AiStatusResponse
from app.services.ai import (
    AiInvalidResponseError,
    AiProvider,
    AiProviderError,
    AiService,
    AiTimeoutError,
    get_ai_provider,
)

router = APIRouter(prefix="/ai", tags=["AI Writing"])


@router.get("/status", response_model=AiStatusResponse)
async def ai_status(
    current_user: User = Depends(get_current_user),
) -> AiStatusResponse:
    # Computed inline (not via the provider dependency) so an unconfigured
    # deployment reports configured=False instead of erroring.
    try:
        provider = get_ai_provider()
    except HTTPException:
        return AiStatusResponse(
            configured=False,
            is_mock=False,
            provider="unavailable",
            model=settings.AI_MODEL,
        )
    return AiStatusResponse(
        configured=True,
        is_mock=provider.is_mock,
        provider=provider.name,
        model=provider.model,
    )


@router.post("/assist", response_model=AiAssistResponse)
async def ai_assist(
    payload: AiAssistRequest,
    current_user: User = Depends(get_current_user),
    provider: AiProvider = Depends(get_ai_provider),
) -> AiAssistResponse:
    # Per-user bucket (in addition to the global limiter conventions). The
    # limiter honours AUTH_RATE_LIMIT_ENABLED, so tests stay deterministic.
    limiter.check(
        f"ai-assist:{current_user.id}", settings.AI_RATE_LIMIT_PER_MINUTE
    )
    if len(payload.text) > settings.AI_MAX_INPUT_CHARS:
        raise HTTPException(
            status_code=422,
            detail=(
                f"Text is too long. Please keep it under "
                f"{settings.AI_MAX_INPUT_CHARS} characters."
            ),
        )
    try:
        return await AiService(provider).assist(payload)
    except AiTimeoutError:
        raise HTTPException(
            status_code=504,
            detail="The AI service took too long to respond. Please try again.",
        ) from None
    except AiInvalidResponseError:
        raise HTTPException(
            status_code=502,
            detail="The AI service returned an unexpected response. Please try again.",
        ) from None
    except AiProviderError:
        raise HTTPException(
            status_code=502,
            detail="The AI service is temporarily unavailable. Please try again.",
        ) from None
