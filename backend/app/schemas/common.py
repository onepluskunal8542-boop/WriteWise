"""Shared Pydantic schemas used across routes."""
from __future__ import annotations

from pydantic import BaseModel


class HealthStatus(BaseModel):
    status: str
    service: str
    version: str
