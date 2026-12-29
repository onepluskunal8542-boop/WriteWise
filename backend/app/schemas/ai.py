"""Schemas for the AI Writing Assistant (Phase 4).

The request is operation-driven: every operation has dedicated prompt
instructions server-side (see app.services.ai_prompts). The response is a
strict, validated structure shared by all operations; `analysis` is only
populated for the `analyse` operation. `is_mock` is True when a response was
produced by the development mock provider instead of a real AI model.
"""
from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

Tone = Literal[
    "formal",
    "professional",
    "friendly",
    "concise",
    "persuasive",
    "confident",
    "academic",
    "conversational",
]

RewriteStyle = Literal["professional", "natural", "simple", "engaging"]

# Optional output language (integration pass: organisation default language
# from Phase 6 settings is sent here by the AI Studio; absent = model's
# default, i.e. the language of the input text).
Language = Literal["en", "hi", "es", "fr", "de"]
SummaryStyle = Literal["short", "bullets", "key_takeaways"]

AiOperation = Literal[
    "grammar",
    "improve",
    "rewrite",
    "restructure",
    "tone",
    "shorten",
    "expand",
    "summarise",
    "analyse",
]

# Hard ceiling mirrored by settings.AI_MAX_INPUT_CHARS (enforced again
# against the live setting in the route so it stays configurable).
MAX_INPUT_CHARS = 8000


class AiAssistRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    operation: AiOperation
    text: str = Field(min_length=1, max_length=MAX_INPUT_CHARS)
    tone: Tone | None = None
    style: str | None = None
    language: Language | None = None

    @field_validator("text")
    @classmethod
    def _text_not_blank(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("Please enter some text to work with.")
        return value

    @model_validator(mode="after")
    def _validate_operation_options(self) -> "AiAssistRequest":
        if self.operation == "tone":
            if not self.tone:
                raise ValueError("A tone is required for the tone operation.")
        elif self.tone is not None:
            raise ValueError("Tone only applies to the tone operation.")

        if self.operation == "rewrite":
            if self.style is not None and self.style not in (
                "professional",
                "natural",
                "simple",
                "engaging",
            ):
                raise ValueError("Invalid rewrite style.")
        elif self.operation == "summarise":
            if self.style is not None and self.style not in (
                "short",
                "bullets",
                "key_takeaways",
            ):
                raise ValueError("Invalid summary style.")
        elif self.style is not None:
            raise ValueError("Style only applies to rewrite and summarise operations.")
        return self


class AnalysisOut(BaseModel):
    """AI-generated writing assessment (analyse operation only)."""

    model_config = ConfigDict(extra="ignore")

    overall_score: int = Field(ge=0, le=100)
    grammar: str = ""
    clarity: str = ""
    readability: str = ""
    tone_consistency: str = ""
    repetition: str = ""
    suggestions: list[str] = Field(default_factory=list)


class AiModelOutput(BaseModel):
    """Validated shape expected back from the AI provider (JSON mode)."""

    model_config = ConfigDict(extra="ignore")

    result_text: str = Field(min_length=1)
    explanation: str = ""
    suggestions: list[str] = Field(default_factory=list)
    analysis: AnalysisOut | None = None


class AiAssistResponse(BaseModel):
    operation: str
    tone: str | None = None
    style: str | None = None
    original_text: str
    result_text: str
    explanation: str = ""
    suggestions: list[str] = Field(default_factory=list)
    analysis: AnalysisOut | None = None
    provider: str
    model: str
    is_mock: bool = False


class AiStatusResponse(BaseModel):
    configured: bool
    is_mock: bool
    provider: str
    model: str
