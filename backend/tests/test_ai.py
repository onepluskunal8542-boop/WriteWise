"""Phase 4 tests: AI Writing Assistant endpoints.

Deterministic via stub providers (including the real development
MockProvider). Covers auth enforcement, every operation, validation,
provider failure mapping (timeout/error/invalid JSON), credential
protection, and the production mock refusal. The OpenAI-compatible
provider's HTTP/JSON handling is unit-tested with an httpx MockTransport.
"""
from __future__ import annotations

import json

import httpx
import pytest

from app.core.config import settings
from app.main import app
from app.services.ai import (
    AiInvalidResponseError,
    AiProviderError,
    AiTimeoutError,
    MockProvider,
    OpenAICompatibleProvider,
    get_ai_provider,
)

PASSWORD = "Passw0rd1"
SAMPLE = "teh team recieved the the report yesterday and it was great"


def bearer(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


async def register_token(client, email="writer@example.com") -> str:
    resp = await client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Test Writer",
            "email": email,
            "password": PASSWORD,
            "confirm_password": PASSWORD,
            "accept_terms": True,
        },
    )
    assert resp.status_code == 201, resp.text
    return resp.json()["access_token"]


def use_provider(provider) -> None:
    app.dependency_overrides[get_ai_provider] = lambda: provider


@pytest.fixture(autouse=True)
def _clear_ai_override():
    yield
    app.dependency_overrides.pop(get_ai_provider, None)


@pytest.fixture
async def auth_client(client):
    token = await register_token(client)
    return client, bearer(token)


# --------------------------------------------------------------------- stubs
class TimeoutStub:
    name = "stub-timeout"
    model = "stub"
    is_mock = False

    async def generate(self, **kwargs):
        raise AiTimeoutError("simulated timeout")


class ErrorStub:
    name = "stub-error"
    model = "stub"
    is_mock = False

    async def generate(self, **kwargs):
        raise AiProviderError("provider rejected key sk-secret-12345")


class InvalidStub:
    name = "stub-invalid"
    model = "stub"
    is_mock = False

    async def generate(self, **kwargs):
        return {"unexpected": True}


class NoAnalysisStub:
    name = "stub-noanalysis"
    model = "stub"
    is_mock = False

    async def generate(self, **kwargs):
        return {"result_text": "Some verdict.", "explanation": "", "suggestions": []}


# ---------------------------------------------------------------- auth / misc
@pytest.mark.asyncio
async def test_ai_requires_authentication(client):
    resp = await client.post(
        "/api/v1/ai/assist", json={"operation": "improve", "text": SAMPLE}
    )
    assert resp.status_code == 401
    resp = await client.get("/api/v1/ai/status")
    assert resp.status_code == 401


@pytest.mark.asyncio
async def test_ai_default_mock_status(auth_client, monkeypatch):
    client, headers = auth_client
    # Deterministic regardless of any local .env (e.g. a live Groq key):
    # with no key configured and mock enabled outside production → mock.
    monkeypatch.setattr(settings, "AI_API_KEY", "")
    monkeypatch.setattr(settings, "OPENAI_API_KEY", "")
    monkeypatch.setattr(settings, "AI_MOCK_ENABLED", True)
    monkeypatch.setattr(settings, "ENVIRONMENT", "development")
    resp = await client.get("/api/v1/ai/status", headers=headers)
    assert resp.status_code == 200
    body = resp.json()
    assert body["configured"] is True
    assert body["is_mock"] is True
    assert body["provider"] == "mock"


@pytest.mark.asyncio
async def test_ai_status_never_exposes_key(auth_client, monkeypatch):
    client, headers = auth_client
    monkeypatch.setattr(settings, "AI_API_KEY", "sk-test-secret-value")
    resp = await client.get("/api/v1/ai/status", headers=headers)
    assert resp.status_code == 200
    body = resp.json()
    assert body["provider"] == "openai-compatible"
    assert body["configured"] is True
    assert "sk-test-secret" not in resp.text


@pytest.mark.asyncio
async def test_ai_mock_refused_in_production(auth_client, monkeypatch):
    client, headers = auth_client
    monkeypatch.setattr(settings, "ENVIRONMENT", "production")
    monkeypatch.setattr(settings, "AI_API_KEY", "")
    monkeypatch.setattr(settings, "OPENAI_API_KEY", "")
    monkeypatch.setattr(settings, "AI_MOCK_ENABLED", True)
    resp = await client.post(
        "/api/v1/ai/assist",
        json={"operation": "improve", "text": SAMPLE},
        headers=headers,
    )
    assert resp.status_code == 503
    status = await client.get("/api/v1/ai/status", headers=headers)
    assert status.status_code == 200
    assert status.json()["configured"] is False
    assert status.json()["provider"] == "unavailable"


# ---------------------------------------------------------------- operations
@pytest.mark.asyncio
async def test_ai_grammar_with_mock_provider(auth_client):
    client, headers = auth_client
    use_provider(MockProvider())
    resp = await client.post(
        "/api/v1/ai/assist",
        json={"operation": "grammar", "text": SAMPLE},
        headers=headers,
    )
    assert resp.status_code == 200, resp.text
    body = resp.json()
    assert body["operation"] == "grammar"
    assert body["is_mock"] is True
    assert "teh" not in body["result_text"]
    assert "the the" not in body["result_text"].lower()
    assert body["result_text"].endswith(".")
    assert body["original_text"] == SAMPLE


@pytest.mark.asyncio
@pytest.mark.parametrize(
    "payload",
    [
        {"operation": "improve", "text": SAMPLE},
        {"operation": "rewrite", "text": SAMPLE, "style": "professional"},
        {"operation": "rewrite", "text": SAMPLE, "style": "simple"},
        {"operation": "restructure", "text": SAMPLE},
        {"operation": "tone", "text": "We can't do it maybe", "tone": "formal"},
        {"operation": "tone", "text": "We cannot complete the task.", "tone": "friendly"},
        {"operation": "shorten", "text": "This is really very just a long winded sentence about stuff."},
        {"operation": "expand", "text": "The launch went well."},
        {"operation": "summarise", "text": "First point is here. Second point follows. Third point ends it.", "style": "bullets"},
        {"operation": "summarise", "text": "First point is here. Second point follows.", "style": "key_takeaways"},
        {"operation": "summarise", "text": "First point is here. Second point follows.", "style": "short"},
    ],
)
async def test_ai_operations_with_mock(auth_client, payload):
    client, headers = auth_client
    use_provider(MockProvider())
    resp = await client.post("/api/v1/ai/assist", json=payload, headers=headers)
    assert resp.status_code == 200, resp.text
    body = resp.json()
    assert body["operation"] == payload["operation"]
    assert body["result_text"].strip()
    assert body["provider"] == "mock"
    if payload["operation"] == "tone":
        assert body["tone"] == payload["tone"]
    if payload["operation"] == "summarise" and payload.get("style") in ("bullets", "key_takeaways"):
        assert "•" in body["result_text"]


@pytest.mark.asyncio
async def test_ai_tone_formal_expands_contractions(auth_client):
    client, headers = auth_client
    use_provider(MockProvider())
    resp = await client.post(
        "/api/v1/ai/assist",
        json={"operation": "tone", "text": "We can't finish, don't worry.", "tone": "formal"},
        headers=headers,
    )
    assert resp.status_code == 200
    result = resp.json()["result_text"].lower()
    assert "cannot" in result
    assert "can't" not in result


@pytest.mark.asyncio
async def test_ai_analyse_returns_structured_assessment(auth_client):
    client, headers = auth_client
    use_provider(MockProvider())
    resp = await client.post(
        "/api/v1/ai/assist",
        json={
            "operation": "analyse",
            "text": "teh report was good. it covers teh numbers and the the results",
        },
        headers=headers,
    )
    assert resp.status_code == 200, resp.text
    body = resp.json()
    analysis = body["analysis"]
    assert analysis is not None
    assert 0 <= analysis["overall_score"] <= 100
    for field in ("grammar", "clarity", "readability", "tone_consistency", "repetition"):
        assert isinstance(analysis[field], str) and analysis[field]
    assert isinstance(analysis["suggestions"], list) and analysis["suggestions"]


@pytest.mark.asyncio
async def test_ai_analyse_score_varies_with_quality(auth_client):
    client, headers = auth_client
    use_provider(MockProvider())
    clean = await client.post(
        "/api/v1/ai/assist",
        json={"operation": "analyse", "text": "The quarterly report is complete. Revenue grew steadily across all regions."},
        headers=headers,
    )
    messy = await client.post(
        "/api/v1/ai/assist",
        json={"operation": "analyse", "text": "teh report was teh the good good and recieved many errors everywhere in it and nobody could read it properly at all really"},
        headers=headers,
    )
    assert clean.json()["analysis"]["overall_score"] > messy.json()["analysis"]["overall_score"]


# ---------------------------------------------------------------- validation
@pytest.mark.asyncio
async def test_ai_invalid_operation_rejected(auth_client):
    client, headers = auth_client
    resp = await client.post(
        "/api/v1/ai/assist",
        json={"operation": "write-my-essay", "text": SAMPLE},
        headers=headers,
    )
    assert resp.status_code == 422


@pytest.mark.asyncio
async def test_ai_empty_input_rejected(auth_client):
    client, headers = auth_client
    for text in ("", "   ", "\n\t"):
        resp = await client.post(
            "/api/v1/ai/assist",
            json={"operation": "improve", "text": text},
            headers=headers,
        )
        assert resp.status_code == 422, repr(text)


@pytest.mark.asyncio
async def test_ai_tone_requires_tone_value(auth_client):
    client, headers = auth_client
    resp = await client.post(
        "/api/v1/ai/assist",
        json={"operation": "tone", "text": SAMPLE},
        headers=headers,
    )
    assert resp.status_code == 422
    resp = await client.post(
        "/api/v1/ai/assist",
        json={"operation": "tone", "text": SAMPLE, "tone": "pirate"},
        headers=headers,
    )
    assert resp.status_code == 422


@pytest.mark.asyncio
async def test_ai_input_size_limit(auth_client, monkeypatch):
    client, headers = auth_client
    monkeypatch.setattr(settings, "AI_MAX_INPUT_CHARS", 100)
    resp = await client.post(
        "/api/v1/ai/assist",
        json={"operation": "improve", "text": "word " * 40},
        headers=headers,
    )
    assert resp.status_code == 422


@pytest.mark.asyncio
async def test_ai_invalid_style_rejected(auth_client):
    client, headers = auth_client
    resp = await client.post(
        "/api/v1/ai/assist",
        json={"operation": "rewrite", "text": SAMPLE, "style": "dramatic"},
        headers=headers,
    )
    assert resp.status_code == 422


# --------------------------------------------------------------- provider errs
@pytest.mark.asyncio
async def test_ai_provider_timeout_maps_to_504(auth_client):
    client, headers = auth_client
    use_provider(TimeoutStub())
    resp = await client.post(
        "/api/v1/ai/assist",
        json={"operation": "improve", "text": SAMPLE},
        headers=headers,
    )
    assert resp.status_code == 504
    assert "try again" in resp.json()["detail"].lower()


@pytest.mark.asyncio
async def test_ai_provider_error_maps_to_502_without_leaks(auth_client):
    client, headers = auth_client
    use_provider(ErrorStub())
    resp = await client.post(
        "/api/v1/ai/assist",
        json={"operation": "improve", "text": SAMPLE},
        headers=headers,
    )
    assert resp.status_code == 502
    assert "sk-secret" not in resp.text
    assert "secret" not in resp.text.lower()


@pytest.mark.asyncio
async def test_ai_invalid_structured_response_maps_to_502(auth_client):
    client, headers = auth_client
    use_provider(InvalidStub())
    resp = await client.post(
        "/api/v1/ai/assist",
        json={"operation": "grammar", "text": SAMPLE},
        headers=headers,
    )
    assert resp.status_code == 502


@pytest.mark.asyncio
async def test_ai_analyse_without_analysis_is_invalid(auth_client):
    client, headers = auth_client
    use_provider(NoAnalysisStub())
    resp = await client.post(
        "/api/v1/ai/assist",
        json={"operation": "analyse", "text": SAMPLE},
        headers=headers,
    )
    assert resp.status_code == 502


# ------------------------------------------- OpenAI-compatible provider unit
def _chat_completion(content: str) -> dict:
    return {"choices": [{"message": {"content": content}}]}


@pytest.mark.asyncio
async def test_openai_provider_parses_json_response():
    seen = {}

    def handler(request: httpx.Request) -> httpx.Response:
        seen["auth"] = request.headers.get("Authorization")
        seen["url"] = str(request.url)
        seen["model"] = json.loads(request.content)["model"]
        payload = {
            "result_text": "Fixed text.",
            "explanation": "Cleaned up.",
            "suggestions": ["Tip."],
        }
        return httpx.Response(200, json=_chat_completion(json.dumps(payload)))

    provider = OpenAICompatibleProvider(
        api_key="sk-unit-test",
        base_url="https://api.example.test/v1",
        model="test-model",
        timeout_seconds=5,
        transport=httpx.MockTransport(handler),
    )
    result = await provider.generate(operation="improve", text="raw text")
    assert result["result_text"] == "Fixed text."
    assert seen["auth"] == "Bearer sk-unit-test"
    assert seen["url"].endswith("/v1/chat/completions")
    assert seen["model"] == "test-model"


@pytest.mark.asyncio
async def test_openai_provider_strips_code_fences():
    payload = {"result_text": "Ok.", "explanation": "", "suggestions": []}

    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(
            200, json=_chat_completion("```json\n" + json.dumps(payload) + "\n```")
        )

    provider = OpenAICompatibleProvider(
        api_key="sk-x",
        base_url="https://api.example.test/v1",
        model="m",
        timeout_seconds=5,
        transport=httpx.MockTransport(handler),
    )
    result = await provider.generate(operation="grammar", text="raw")
    assert result["result_text"] == "Ok."


@pytest.mark.asyncio
async def test_openai_provider_http_error_is_safe():
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(401, json={"error": "invalid key sk-unit-test"})

    provider = OpenAICompatibleProvider(
        api_key="sk-unit-test",
        base_url="https://api.example.test/v1",
        model="m",
        timeout_seconds=5,
        transport=httpx.MockTransport(handler),
    )
    with pytest.raises(AiProviderError):
        await provider.generate(operation="improve", text="raw")


@pytest.mark.asyncio
async def test_openai_provider_non_json_content_is_invalid():
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(200, json=_chat_completion("not json at all"))

    provider = OpenAICompatibleProvider(
        api_key="sk-x",
        base_url="https://api.example.test/v1",
        model="m",
        timeout_seconds=5,
        transport=httpx.MockTransport(handler),
    )
    with pytest.raises(AiInvalidResponseError):
        await provider.generate(operation="improve", text="raw")


# ------------------------------------------------------- language (org prefs)
def test_build_messages_includes_language_guidance():
    from app.services.ai_prompts import build_messages

    system_hi, _ = build_messages(operation="improve", text="Hello.", language="hi")
    assert "Hindi" in system_hi
    system_none, _ = build_messages(operation="grammar", text="Hello.")
    assert "Hindi" not in system_none


@pytest.mark.asyncio
async def test_ai_assist_accepts_valid_language(auth_client):
    client, headers = auth_client
    resp = await client.post(
        "/api/v1/ai/assist",
        json={"operation": "improve", "text": SAMPLE, "language": "hi"},
        headers=headers,
    )
    assert resp.status_code == 200, resp.text


@pytest.mark.asyncio
async def test_ai_assist_rejects_unknown_language(auth_client):
    client, headers = auth_client
    resp = await client.post(
        "/api/v1/ai/assist",
        json={"operation": "improve", "text": SAMPLE, "language": "xx"},
        headers=headers,
    )
    assert resp.status_code == 422
