"""Rich-text (TipTap/ProseMirror JSON) helpers.

Documents and personal templates store editor JSON. Everything that needs
plain text — list previews, word counts, AI Studio handoff — derives it
here so the JSON is the single source of truth.
"""
from __future__ import annotations

import re
from typing import Any

_BLOCK_ENDINGS = {"paragraph", "heading", "listItem", "blockquote", "codeBlock"}


def extract_text(content: dict[str, Any] | None) -> str:
    """Flatten a TipTap JSON document into plain text."""
    if not content:
        return ""
    parts: list[str] = []

    def walk(node: dict[str, Any]) -> None:
        node_type = node.get("type")
        if node_type == "text":
            parts.append(str(node.get("text", "")))
            return
        if node_type == "hardBreak":
            parts.append("\n")
            return
        for child in node.get("content", []) or []:
            if isinstance(child, dict):
                walk(child)
        if node_type in _BLOCK_ENDINGS:
            parts.append("\n")

    walk(content)
    text = "".join(parts)
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip()


def count_words(text: str) -> int:
    return len(text.split()) if text.strip() else 0


def make_preview(text: str, limit: int = 200) -> str:
    return " ".join(text.split())[:limit]


def text_to_rich_doc(text: str) -> dict[str, Any]:
    """Convert plain text (paragraphs separated by blank lines) to TipTap JSON."""
    paragraphs = [p.strip() for p in re.split(r"\n{2,}", text or "") if p.strip()]
    if not paragraphs:
        return {"type": "doc", "content": [{"type": "paragraph"}]}
    content: list[dict[str, Any]] = []
    for paragraph in paragraphs:
        nodes: list[dict[str, Any]] = []
        for index, line in enumerate(paragraph.split("\n")):
            if index:
                nodes.append({"type": "hardBreak"})
            if line:
                nodes.append({"type": "text", "text": line})
        content.append({"type": "paragraph", "content": nodes} if nodes else {"type": "paragraph"})
    return {"type": "doc", "content": content}


def refresh_derived_fields(record: Any) -> None:
    """Recompute word_count/preview on a Document row from its content JSON."""
    text = extract_text(record.content if hasattr(record, "content") else None)
    record.word_count = count_words(text)
    record.preview = make_preview(text)
