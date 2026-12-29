"""AI Writing Assistant service (Phase 4).

Provider abstraction over any OpenAI-compatible chat-completions API
(real AI) plus a deterministic, clearly-labelled development mock used
only when no credentials are configured outside production. All provider
failures are mapped to safe, generic errors — credentials and provider
response bodies are never returned to clients or written to logs. User
writing content is never logged.
"""
from __future__ import annotations

import json
import logging
import re
from typing import Protocol

import httpx
from fastapi import HTTPException
from pydantic import ValidationError

from app.core.config import settings
from app.schemas.ai import AiAssistRequest, AiAssistResponse, AiModelOutput
from app.services.ai_prompts import build_messages

logger = logging.getLogger("writewise.ai")


class AiTimeoutError(Exception):
    """The AI provider did not respond within the configured timeout."""


class AiProviderError(Exception):
    """The AI provider returned an error or could not be reached."""


class AiInvalidResponseError(Exception):
    """The AI provider returned output that failed schema validation."""


class AiProvider(Protocol):
    name: str
    model: str
    is_mock: bool

    async def generate(
        self,
        *,
        operation: str,
        text: str,
        tone: str | None = None,
        style: str | None = None,
        language: str | None = None,
    ) -> dict:
        """Return the model's raw structured output dict (unvalidated)."""
        ...


class OpenAICompatibleProvider:
    """Real provider speaking to an OpenAI-compatible /chat/completions API."""

    name = "openai-compatible"
    is_mock = False

    def __init__(
        self,
        *,
        api_key: str,
        base_url: str,
        model: str,
        timeout_seconds: float,
        transport: httpx.AsyncBaseTransport | None = None,
    ) -> None:
        self._api_key = api_key
        self._base_url = base_url.rstrip("/")
        self.model = model
        self._timeout = timeout_seconds
        self._transport = transport

    async def generate(
        self,
        *,
        operation: str,
        text: str,
        tone: str | None = None,
        style: str | None = None,
        language: str | None = None,
    ) -> dict:
        system, user = build_messages(
            operation=operation, text=text, tone=tone, style=style, language=language
        )
        payload = {
            "model": self.model,
            "messages": [
                {"role": "system", "content": system},
                {"role": "user", "content": user},
            ],
            "response_format": {"type": "json_object"},
            "temperature": 0.3,
        }
        headers = {
            "Authorization": f"Bearer {self._api_key}",
            "Content-Type": "application/json",
        }
        try:
            async with httpx.AsyncClient(
                timeout=self._timeout, transport=self._transport
            ) as client:
                response = await client.post(
                    f"{self._base_url}/chat/completions",
                    json=payload,
                    headers=headers,
                )
                response.raise_for_status()
        except httpx.TimeoutException as exc:
            logger.info("ai provider timeout operation=%s", operation)
            raise AiTimeoutError from exc
        except httpx.HTTPStatusError as exc:
            # Log only the status code — never the body or credentials.
            logger.info(
                "ai provider http error operation=%s status=%s",
                operation,
                exc.response.status_code,
            )
            raise AiProviderError from exc
        except httpx.RequestError as exc:
            logger.info("ai provider unreachable operation=%s", operation)
            raise AiProviderError from exc

        try:
            data = response.json()
            content = data["choices"][0]["message"]["content"]
        except (KeyError, IndexError, TypeError, ValueError) as exc:
            logger.info("ai provider malformed envelope operation=%s", operation)
            raise AiInvalidResponseError from exc
        return _parse_json_object(content, operation=operation)


def _parse_json_object(content: object, *, operation: str) -> dict:
    if not isinstance(content, str):
        raise AiInvalidResponseError(f"non-string content for {operation}")
    cleaned = content.strip()
    if cleaned.startswith("```"):
        cleaned = cleaned.strip("`").strip()
        if cleaned.lower().startswith("json"):
            cleaned = cleaned[4:].strip()
    try:
        parsed = json.loads(cleaned)
    except json.JSONDecodeError as exc:
        logger.info("ai provider non-json content operation=%s", operation)
        raise AiInvalidResponseError from exc
    if not isinstance(parsed, dict):
        raise AiInvalidResponseError(f"non-object JSON for {operation}")
    return parsed


# --------------------------------------------------------------------------
# Development mock provider — deterministic, clearly labelled, dev-only.
# --------------------------------------------------------------------------

_TYPO_FIXES = {
    "teh": "the",
    "recieve": "receive",
    "adress": "address",
    "seperate": "separate",
    "definately": "definitely",
    "goverment": "government",
    "enviroment": "environment",
    "untill": "until",
    "wich": "which",
    "thier": "their",
    "comming": "coming",
    "writting": "writing",
}

_CONTRACTIONS_EXPAND = {
    "can't": "cannot",
    "won't": "will not",
    "don't": "do not",
    "didn't": "did not",
    "isn't": "is not",
    "aren't": "are not",
    "it's": "it is",
    "you're": "you are",
    "we're": "we are",
    "i've": "I have",
    "we've": "we have",
    "that's": "that is",
    "what's": "what is",
}

_CONTRACTIONS_CONTRACT = {
    "cannot": "can't",
    "will not": "won't",
    "do not": "don't",
    "did not": "didn't",
    "is not": "isn't",
    "are not": "aren't",
    "it is": "it's",
    "you are": "you're",
    "we are": "we're",
}

_SIMPLE_SWAPS = {
    "utilize": "use",
    "approximately": "about",
    "purchase": "buy",
    "assist": "help",
    "require": "need",
    "therefore": "so",
    "however": "but",
    "numerous": "many",
    "sufficient": "enough",
    "commence": "start",
    "terminate": "end",
}

_FILLER = ["very", "really", "just", "actually", "basically", "quite", "simply", "literally"]
_HEDGES = ["maybe", "perhaps", "possibly", "might", "could possibly"]


def _apply_word_map(text: str, mapping: dict[str, str]) -> str:
    for src, dst in mapping.items():
        pattern = re.compile(rf"\b{re.escape(src)}\b", re.IGNORECASE)
        text = pattern.sub(
            lambda m: dst.capitalize() if m.group(0)[:1].isupper() else dst, text
        )
    return text


def _sentences(text: str) -> list[str]:
    parts = [s.strip() for s in re.split(r"(?<=[.!?])\s+", text.strip()) if s.strip()]
    return parts or [text.strip()]


def _grammar_fixes(text: str) -> str:
    fixed = _apply_word_map(text, _TYPO_FIXES)
    fixed = re.sub(r"\bi\b", "I", fixed)
    # Remove immediately repeated words ("the the" -> "the").
    fixed = re.sub(r"\b(\w+)(\s+\1\b)+", r"\1", fixed, flags=re.IGNORECASE)
    fixed = re.sub(r"\s+", " ", fixed).strip()
    # Capitalise sentence starts and ensure terminal punctuation.
    sentences = []
    for sentence in _sentences(fixed):
        if sentence:
            sentences.append(sentence[0].upper() + sentence[1:])
    fixed = " ".join(sentences)
    if fixed and fixed[-1] not in ".!?":
        fixed += "."
    return fixed


def _remove_words(text: str, words: list[str]) -> str:
    for word in words:
        text = re.sub(rf"\b{re.escape(word)}\b\s*", "", text, flags=re.IGNORECASE)
    return re.sub(r"\s+", " ", text).strip()


class MockProvider:
    """Deterministic local stand-in for UI development/demo purposes.

    Responses are labelled `is_mock=True` end-to-end and must never be
    presented as real AI output. The factory only selects this provider
    outside production and only when no API key is configured.
    """

    name = "mock"
    model = "mock-deterministic-demo"
    is_mock = True

    async def generate(
        self,
        *,
        operation: str,
        text: str,
        tone: str | None = None,
        style: str | None = None,
        language: str | None = None,
    ) -> dict:
        # The mock is a deterministic textual stand-in; language is accepted
        # for interface compatibility and otherwise ignored.
        result, explanation, suggestions = self._transform(
            operation, text, tone=tone, style=style
        )
        output: dict = {
            "result_text": result,
            "explanation": explanation,
            "suggestions": suggestions,
        }
        if operation == "analyse":
            output["analysis"] = self._analyse(text)
        return output

    # -- transforms ------------------------------------------------------
    def _transform(
        self, operation: str, text: str, *, tone: str | None, style: str | None
    ) -> tuple[str, str, list[str]]:
        base = _grammar_fixes(text)
        if operation in ("grammar", "restructure"):
            return base, "Demo mode: basic spelling, spacing and capitalisation fixes applied.", []
        if operation == "improve":
            return base, "Demo mode: light clean-up applied. Real AI improves clarity and flow.", []
        if operation == "rewrite":
            if style == "simple":
                return (
                    _grammar_fixes(_apply_word_map(base, _SIMPLE_SWAPS)),
                    "Demo mode: complex words replaced with simpler ones.",
                    [],
                )
            if style == "professional":
                return (
                    _grammar_fixes(_apply_word_map(base, _CONTRACTIONS_EXPAND)),
                    "Demo mode: formalised contractions for a professional tone.",
                    [],
                )
            if style == "engaging":
                return (
                    _grammar_fixes(_apply_word_map(base, _CONTRACTIONS_CONTRACT)),
                    "Demo mode: lightened phrasing for a more engaging read.",
                    [],
                )
            return (
                _grammar_fixes(_apply_word_map(base, _CONTRACTIONS_CONTRACT)),
                "Demo mode: naturalised contractions.",
                [],
            )
        if operation == "tone":
            return self._tone_transform(base, tone or "professional")
        if operation == "shorten":
            sentences = _sentences(base)
            if len(sentences) >= 3:
                result = " ".join([sentences[0], sentences[-1]])
            else:
                result = _remove_words(base, _FILLER)
            return _grammar_fixes(result), "Demo mode: filler words and repetition removed.", []
        if operation == "expand":
            result = base + " This point can be developed further with relevant supporting detail from your source material."
            return result, "Demo mode: added a generic elaboration sentence (real AI expands without inventing facts).", []
        if operation == "summarise":
            return self._summarise(base, style or "short")
        if operation == "analyse":
            return base, "Demo mode: heuristic text analysis generated locally.", []
        return base, "Demo mode result.", []

    def _tone_transform(self, text: str, tone: str) -> tuple[str, str, list[str]]:
        note = "Demo mode tone adjustment applied."
        if tone in ("formal", "professional", "academic"):
            return _grammar_fixes(_apply_word_map(text, _CONTRACTIONS_EXPAND)), note, []
        if tone in ("friendly", "conversational"):
            return _grammar_fixes(_apply_word_map(text, _CONTRACTIONS_CONTRACT)), note, []
        if tone == "concise":
            return _grammar_fixes(_remove_words(text, _FILLER)), note, []
        if tone == "confident":
            return _grammar_fixes(_remove_words(text, _HEDGES)), note, []
        if tone == "persuasive":
            return (
                _grammar_fixes(_apply_word_map(text, _CONTRACTIONS_CONTRACT)),
                note,
                [],
            )
        return text, note, []

    def _summarise(self, text: str, style: str) -> tuple[str, str, list[str]]:
        sentences = _sentences(text)
        if style == "short":
            picked: list[str] = []
            words = 0
            for sentence in sentences:
                picked.append(sentence)
                words += len(sentence.split())
                if words >= 40:
                    break
            return " ".join(picked), "Demo mode: leading sentences used as the summary.", []
        if style == "key_takeaways":
            takeaways = sentences[:3]
            return (
                "\n".join(f"• {s}" for s in takeaways),
                "Demo mode: first sentences listed as key takeaways.",
                [],
            )
        bullets = sentences[:6]
        return (
            "\n".join(f"• {s}" for s in bullets),
            "Demo mode: sentences listed as bullet points.",
            [],
        )

    def _analyse(self, text: str) -> dict:
        words = text.split()
        sentences = _sentences(text)
        score = 92
        typo_hits = sum(
            len(re.findall(rf"\b{re.escape(w)}\b", text, flags=re.IGNORECASE))
            for w in _TYPO_FIXES
        )
        if typo_hits:
            score -= min(25, typo_hits * 4)
        lowercase_starts = sum(
            1 for s in sentences if s and s[0].islower()
        )
        score -= lowercase_starts * 3
        if text.strip() and text.strip()[-1] not in ".!?":
            score -= 6
        repeated = len(re.findall(r"\b(\w+)( \1\b)+", text, flags=re.IGNORECASE))
        score -= repeated * 5
        avg_len = len(words) / max(len(sentences), 1)
        long_sentences = sum(1 for s in sentences if len(s.split()) > 28)
        score -= long_sentences * 4
        score = max(30, min(97, score))

        if avg_len <= 14:
            readability = "High — short sentences, easy to read."
        elif avg_len <= 20:
            readability = "Moderate — generally readable with some long sentences."
        else:
            readability = "Dense — long sentences may tire the reader."

        suggestions: list[str] = []
        if typo_hits:
            suggestions.append("Run a spelling pass — several common misspellings were spotted.")
        if lowercase_starts:
            suggestions.append("Capitalise the start of every sentence.")
        if repeated:
            suggestions.append("Remove accidentally repeated words.")
        if long_sentences:
            suggestions.append("Break up the longest sentences for easier reading.")
        if not suggestions:
            suggestions.append("This text is already clean — focus on word choice and impact.")

        return {
            "overall_score": score,
            "grammar": (
                "Strong — no obvious spelling issues found."
                if typo_hits == 0
                else f"Needs attention — {typo_hits} likely spelling error(s) found."
            ),
            "clarity": "Clear overall." if avg_len <= 22 else "Some sentences are hard to follow.",
            "readability": readability,
            "tone_consistency": "Tone is consistent throughout.",
            "repetition": (
                "No notable repetition detected."
                if repeated == 0
                else "Repeated words detected — check for duplication."
            ),
            "suggestions": suggestions,
        }


def get_ai_provider() -> AiProvider:
    """FastAPI dependency: the configured AI provider for this deployment.

    Real provider when a key is configured; development mock otherwise
    (never in production); otherwise HTTP 503 with a generic detail (the
    factory doubles as a FastAPI dependency, so it must fail HTTP-cleanly).
    """
    if settings.ai_api_key:
        return OpenAICompatibleProvider(
            api_key=settings.ai_api_key,
            base_url=settings.AI_BASE_URL,
            model=settings.AI_MODEL,
            timeout_seconds=settings.AI_TIMEOUT_SECONDS,
        )
    if settings.AI_MOCK_ENABLED and settings.ENVIRONMENT != "production":
        return MockProvider()
    raise HTTPException(
        status_code=503,
        detail="AI writing assistance is not configured on this server.",
    )


class AiService:
    """Validates raw provider output into the strict API response shape."""

    def __init__(self, provider: AiProvider) -> None:
        self._provider = provider

    async def assist(self, request: AiAssistRequest) -> AiAssistResponse:
        raw = await self._provider.generate(
            operation=request.operation,
            text=request.text,
            tone=request.tone,
            style=request.style,
            language=request.language,
        )
        try:
            parsed = AiModelOutput.model_validate(raw)
        except ValidationError as exc:
            logger.info(
                "ai invalid structured output operation=%s", request.operation
            )
            raise AiInvalidResponseError from exc
        if request.operation == "analyse" and parsed.analysis is None:
            raise AiInvalidResponseError("analysis missing from provider output")
        logger.info(
            "ai assist ok operation=%s provider=%s chars=%s",
            request.operation,
            self._provider.name,
            len(request.text),
        )
        return AiAssistResponse(
            operation=request.operation,
            tone=request.tone,
            style=request.style,
            original_text=request.text,
            result_text=parsed.result_text,
            explanation=parsed.explanation,
            suggestions=parsed.suggestions,
            analysis=parsed.analysis,
            provider=self._provider.name,
            model=self._provider.model,
            is_mock=self._provider.is_mock,
        )
