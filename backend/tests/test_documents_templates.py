"""Phase 5 tests: documents & templates.

Covers owner-scoped CRUD, search/filter/sort/pagination, archive state,
optimistic-concurrency (409), duplication independence, system-template
protection, template→document creation, cross-user rejection (404) and
validation. Runs against the SQLite test override via the real app.
"""
from __future__ import annotations

import pytest

PASSWORD = "Passw0rd1"


def doc(*paragraphs: str) -> dict:
    return {
        "type": "doc",
        "content": [
            {"type": "paragraph", "content": [{"type": "text", "text": p}]}
            for p in paragraphs
        ],
    }


def bearer(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


async def register_token(client, email: str, name: str = "Test User") -> str:
    resp = await client.post(
        "/api/v1/auth/register",
        json={
            "full_name": name,
            "email": email,
            "password": PASSWORD,
            "confirm_password": PASSWORD,
            "accept_terms": True,
        },
    )
    assert resp.status_code == 201, resp.text
    return resp.json()["access_token"]


async def create_doc(client, headers, **payload) -> dict:
    resp = await client.post("/api/v1/documents", json=payload, headers=headers)
    assert resp.status_code == 201, resp.text
    return resp.json()


@pytest.fixture
async def two_users(client):
    token_a = await register_token(client, "alice@example.com", "Alice")
    token_b = await register_token(client, "bob@example.com", "Bob")
    return bearer(token_a), bearer(token_b)


# ------------------------------------------------------------------ documents
@pytest.mark.asyncio
async def test_create_document_defaults(two_users, client):
    ha, _ = two_users
    created = await create_doc(client, ha, title="My first doc")
    assert created["document_type"] == "general"
    assert created["version"] == 1
    assert created["word_count"] == 0
    assert created["is_archived"] is False
    assert created["preview"] == ""


@pytest.mark.asyncio
async def test_create_with_content_derives_word_count_and_preview(two_users, client):
    ha, _ = two_users
    created = await create_doc(
        client,
        ha,
        title="Letter",
        document_type="email",
        content=doc("Hello brave new world today", "Second paragraph here."),
    )
    assert created["word_count"] == 8
    assert created["preview"].startswith("Hello brave new world today")
    assert created["content"]["type"] == "doc"


@pytest.mark.asyncio
async def test_get_document_owner_and_cross_user(two_users, client):
    ha, hb = two_users
    created = await create_doc(client, ha, title="Alice only", content=doc("secret alice text"))
    resp = await client.get(f"/api/v1/documents/{created['id']}", headers=ha)
    assert resp.status_code == 200
    assert resp.json()["title"] == "Alice only"
    resp = await client.get(f"/api/v1/documents/{created['id']}", headers=hb)
    assert resp.status_code == 404
    resp = await client.get("/api/v1/documents")
    assert resp.status_code == 401


@pytest.mark.asyncio
async def test_list_only_own_documents(two_users, client):
    ha, hb = two_users
    await create_doc(client, ha, title="Alice doc")
    await create_doc(client, hb, title="Bob doc")
    resp = await client.get("/api/v1/documents", headers=ha)
    titles = [d["title"] for d in resp.json()["items"]]
    assert titles == ["Alice doc"]
    assert resp.json()["total"] == 1
    assert "content" not in resp.json()["items"][0]


@pytest.mark.asyncio
async def test_search_and_type_filter(two_users, client):
    ha, _ = two_users
    await create_doc(client, ha, title="Quarterly Report", document_type="report", content=doc("numbers and charts"))
    await create_doc(client, ha, title="Cover letter draft", document_type="resume", content=doc("banana smoothie recipe"))
    resp = await client.get("/api/v1/documents?q=quarterly", headers=ha)
    assert [d["title"] for d in resp.json()["items"]] == ["Quarterly Report"]
    resp = await client.get("/api/v1/documents?q=banana", headers=ha)
    assert [d["title"] for d in resp.json()["items"]] == ["Cover letter draft"]
    resp = await client.get("/api/v1/documents?document_type=resume", headers=ha)
    assert [d["title"] for d in resp.json()["items"]] == ["Cover letter draft"]


@pytest.mark.asyncio
async def test_sorting_and_pagination(two_users, client):
    ha, _ = two_users
    await create_doc(client, ha, title="Charlie", content=doc("one two three four five"))
    await create_doc(client, ha, title="Alpha", content=doc("tiny"))
    await create_doc(client, ha, title="Bravo", content=doc("mid size text"))
    resp = await client.get("/api/v1/documents?sort=title", headers=ha)
    assert [d["title"] for d in resp.json()["items"]] == ["Alpha", "Bravo", "Charlie"]
    resp = await client.get("/api/v1/documents?sort=word_count", headers=ha)
    assert resp.json()["items"][0]["title"] == "Charlie"
    resp = await client.get("/api/v1/documents?sort=updated_asc&limit=2&page=2", headers=ha)
    body = resp.json()
    assert body["total"] == 3 and body["page"] == 2 and len(body["items"]) == 1


@pytest.mark.asyncio
async def test_archive_flow(two_users, client):
    ha, _ = two_users
    created = await create_doc(client, ha, title="To archive")
    resp = await client.patch(
        f"/api/v1/documents/{created['id']}",
        json={"is_archived": True},
        headers=ha,
    )
    assert resp.status_code == 200 and resp.json()["is_archived"] is True
    resp = await client.get("/api/v1/documents", headers=ha)
    assert resp.json()["total"] == 0
    resp = await client.get("/api/v1/documents?archived=archived", headers=ha)
    assert resp.json()["total"] == 1
    resp = await client.get("/api/v1/documents?archived=all", headers=ha)
    assert resp.json()["total"] == 1
    # Archived documents remain directly accessible.
    resp = await client.get(f"/api/v1/documents/{created['id']}", headers=ha)
    assert resp.status_code == 200


@pytest.mark.asyncio
async def test_update_persists_and_bumps_version(two_users, client):
    ha, _ = two_users
    created = await create_doc(client, ha, title="Draft", content=doc("rough text"))
    resp = await client.patch(
        f"/api/v1/documents/{created['id']}",
        json={"title": "Final", "content": doc("polished final text here"), "version": 1},
        headers=ha,
    )
    assert resp.status_code == 200, resp.text
    body = resp.json()
    assert body["title"] == "Final"
    assert body["version"] == 2
    assert body["word_count"] == 4
    fetched = await client.get(f"/api/v1/documents/{created['id']}", headers=ha)
    assert fetched.json()["title"] == "Final"


@pytest.mark.asyncio
async def test_stale_version_conflict_409(two_users, client):
    ha, _ = two_users
    created = await create_doc(client, ha, title="Versioned")
    resp = await client.patch(
        f"/api/v1/documents/{created['id']}",
        json={"content": doc("saved by tab A"), "version": 1},
        headers=ha,
    )
    assert resp.status_code == 200
    resp = await client.patch(
        f"/api/v1/documents/{created['id']}",
        json={"content": doc("stale tab B overwrite"), "version": 1},
        headers=ha,
    )
    assert resp.status_code == 409
    fetched = await client.get(f"/api/v1/documents/{created['id']}", headers=ha)
    assert "saved by tab A" in str(fetched.json()["content"])


@pytest.mark.asyncio
async def test_duplicate_is_independent(two_users, client):
    ha, hb = two_users
    created = await create_doc(client, ha, title="Original", content=doc("body text"))
    resp = await client.post(f"/api/v1/documents/{created['id']}/duplicate", headers=ha)
    assert resp.status_code == 201, resp.text
    copy = resp.json()
    assert copy["id"] != created["id"]
    assert copy["title"] == "Copy of Original"
    await client.patch(
        f"/api/v1/documents/{copy['id']}",
        json={"content": doc("changed copy")},
        headers=ha,
    )
    original = await client.get(f"/api/v1/documents/{created['id']}", headers=ha)
    assert "body text" in str(original.json()["content"])
    # Cross-user duplicate is impossible.
    resp = await client.post(f"/api/v1/documents/{created['id']}/duplicate", headers=hb)
    assert resp.status_code == 404


@pytest.mark.asyncio
async def test_delete_document(two_users, client):
    ha, hb = two_users
    created = await create_doc(client, ha, title="Delete me")
    resp = await client.delete(f"/api/v1/documents/{created['id']}", headers=hb)
    assert resp.status_code == 404
    resp = await client.delete(f"/api/v1/documents/{created['id']}", headers=ha)
    assert resp.status_code == 204
    resp = await client.get(f"/api/v1/documents/{created['id']}", headers=ha)
    assert resp.status_code == 404


@pytest.mark.asyncio
async def test_document_validation(two_users, client):
    ha, _ = two_users
    resp = await client.post(
        "/api/v1/documents",
        json={"title": "x", "document_type": "spreadsheet"},
        headers=ha,
    )
    assert resp.status_code == 422
    resp = await client.post(
        "/api/v1/documents", json={"title": "   "}, headers=ha
    )
    assert resp.status_code == 422
    created = await create_doc(client, ha, title="Valid")
    resp = await client.patch(
        f"/api/v1/documents/{created['id']}", json={"title": ""}, headers=ha
    )
    assert resp.status_code == 422


# ------------------------------------------------------------------ templates
@pytest.mark.asyncio
async def test_system_templates_catalogue(two_users, client):
    ha, _ = two_users
    resp = await client.get("/api/v1/templates", headers=ha)
    assert resp.status_code == 200, resp.text
    items = resp.json()
    system = [t for t in items if t["is_system"]]
    assert len(system) >= 15
    categories = {t["category"] for t in system}
    assert categories == {
        "professional_emails",
        "business_reports",
        "academic_writing",
        "job_applications",
        "proposals",
        "general_communication",
    }
    assert all(t["id"].startswith("sys-") for t in system)
    assert all(t["title"] and t["description"] for t in system)
    assert all(t["content"] and t["content"]["type"] == "doc" for t in system)
    assert any(t["featured"] for t in system)


@pytest.mark.asyncio
async def test_template_search_category_and_scope(two_users, client):
    ha, _ = two_users
    resp = await client.get("/api/v1/templates?q=cover+letter", headers=ha)
    assert [t["title"] for t in resp.json()] == ["Cover Letter"]
    resp = await client.get("/api/v1/templates?category=proposals", headers=ha)
    assert {t["title"] for t in resp.json()} == {"Project Proposal", "Business Proposal"}
    resp = await client.get("/api/v1/templates?scope=mine", headers=ha)
    assert resp.json() == []
    resp = await client.get("/api/v1/templates?scope=system", headers=ha)
    assert resp.json() and all(t["is_system"] for t in resp.json())
    resp = await client.get("/api/v1/templates")
    assert resp.status_code == 401


@pytest.mark.asyncio
async def test_personal_template_crud(two_users, client):
    ha, hb = two_users
    resp = await client.post(
        "/api/v1/templates",
        json={
            "title": "My standup note",
            "description": "Daily shorthand",
            "category": "general_communication",
            "content": doc("Yesterday I shipped X."),
        },
        headers=ha,
    )
    assert resp.status_code == 201, resp.text
    created = resp.json()
    assert created["is_system"] is False

    resp = await client.get(f"/api/v1/templates/{created['id']}", headers=ha)
    assert resp.status_code == 200
    resp = await client.get(f"/api/v1/templates/{created['id']}", headers=hb)
    assert resp.status_code == 404

    resp = await client.patch(
        f"/api/v1/templates/{created['id']}",
        json={"title": "My improved standup"},
        headers=ha,
    )
    assert resp.status_code == 200 and resp.json()["title"] == "My improved standup"

    mine = await client.get("/api/v1/templates?scope=mine", headers=ha)
    assert [t["id"] for t in mine.json()] == [created["id"]]

    resp = await client.delete(f"/api/v1/templates/{created['id']}", headers=hb)
    assert resp.status_code == 404
    resp = await client.delete(f"/api/v1/templates/{created['id']}", headers=ha)
    assert resp.status_code == 204
    resp = await client.get(f"/api/v1/templates/{created['id']}", headers=ha)
    assert resp.status_code == 404


@pytest.mark.asyncio
async def test_system_template_protection(two_users, client):
    ha, _ = two_users
    resp = await client.patch(
        "/api/v1/templates/sys-cover-letter",
        json={"title": "Hijacked"},
        headers=ha,
    )
    assert resp.status_code == 403
    resp = await client.delete("/api/v1/templates/sys-cover-letter", headers=ha)
    assert resp.status_code == 403
    resp = await client.get("/api/v1/templates/sys-cover-letter", headers=ha)
    assert resp.status_code == 200 and resp.json()["title"] == "Cover Letter"


@pytest.mark.asyncio
async def test_use_system_template_creates_document(two_users, client):
    ha, _ = two_users
    resp = await client.post("/api/v1/templates/sys-cover-letter/use", headers=ha)
    assert resp.status_code == 201, resp.text
    created = resp.json()
    assert created["title"] == "Cover Letter"
    assert created["document_type"] == "resume"
    assert created["word_count"] > 40
    assert "Dear" in str(created["content"])
    # Using again creates a second, distinct document.
    resp2 = await client.post("/api/v1/templates/sys-cover-letter/use", headers=ha)
    assert resp2.status_code == 201
    assert resp2.json()["id"] != created["id"]


@pytest.mark.asyncio
async def test_use_personal_template_and_unknown(two_users, client):
    ha, hb = two_users
    resp = await client.post(
        "/api/v1/templates",
        json={"title": "Alice letter", "category": "professional_emails", "content": doc("Dear team, hello.")},
        headers=ha,
    )
    tid = resp.json()["id"]
    resp = await client.post(f"/api/v1/templates/{tid}/use", headers=ha)
    assert resp.status_code == 201 and resp.json()["document_type"] == "email"
    resp = await client.post(f"/api/v1/templates/{tid}/use", headers=hb)
    assert resp.status_code == 404
    resp = await client.post("/api/v1/templates/sys-does-not-exist/use", headers=ha)
    assert resp.status_code == 404


@pytest.mark.asyncio
async def test_template_validation(two_users, client):
    ha, _ = two_users
    resp = await client.post(
        "/api/v1/templates",
        json={"title": "x", "category": "marketing"},
        headers=ha,
    )
    assert resp.status_code == 422
    resp = await client.post(
        "/api/v1/templates",
        json={"title": "  ", "category": "proposals"},
        headers=ha,
    )
    assert resp.status_code == 422
