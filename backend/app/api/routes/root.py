"""Root / meta endpoint."""
from __future__ import annotations

from fastapi import APIRouter

router = APIRouter(tags=["meta"])


@router.get("/")
async def root() -> dict:
    return {
        "name": "WriteWise API",
        "tagline": "Write Better. Communicate Smarter.",
        "version": "0.1.0",
        "docs": "/docs",
        "phase": 1,
    }
