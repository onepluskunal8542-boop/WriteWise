/**
 * TipTap (ProseMirror) JSON <-> plain text conversions.
 * Documents/templates store TipTap JSON; previews, word counts and the AI
 * Studio work with the plain-text projection produced here.
 */
export type RichNode = {
  type?: string;
  text?: string;
  attrs?: Record<string, unknown>;
  marks?: Array<{ type: string; attrs?: Record<string, unknown> }>;
  content?: RichNode[];
};

export type RichDoc = RichNode & { type: "doc"; content?: RichNode[] };

const BLOCK_ENDINGS = new Set(["paragraph", "heading", "listItem", "blockquote", "codeBlock"]);

export function docToText(doc: RichDoc | null | undefined): string {
  if (!doc) return "";
  const parts: string[] = [];
  const walk = (node: RichNode): void => {
    if (node.type === "text") {
      parts.push(node.text ?? "");
      return;
    }
    if (node.type === "hardBreak") {
      parts.push("\n");
      return;
    }
    for (const child of node.content ?? []) walk(child);
    if (node.type && BLOCK_ENDINGS.has(node.type)) parts.push("\n");
  };
  walk(doc);
  return parts.join("").replace(/\n{3,}/g, "\n\n").trim();
}

export function textToDoc(text: string): RichDoc {
  const paragraphs = text
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (paragraphs.length === 0) {
    return { type: "doc", content: [{ type: "paragraph" }] };
  }
  return {
    type: "doc",
    content: paragraphs.map((paragraph) => {
      const nodes: RichNode[] = [];
      paragraph.split("\n").forEach((line, index) => {
        if (index > 0) nodes.push({ type: "hardBreak" });
        if (line) nodes.push({ type: "text", text: line });
      });
      return nodes.length
        ? { type: "paragraph", content: nodes }
        : { type: "paragraph" };
    }),
  };
}

export function countWords(text: string): number {
  const trimmed = text.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

export function isEmptyDoc(doc: RichDoc | null | undefined): boolean {
  return docToText(doc).length === 0;
}

export const EMPTY_DOC: RichDoc = {
  type: "doc",
  content: [{ type: "paragraph" }],
};
