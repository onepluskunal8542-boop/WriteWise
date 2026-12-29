import { useEffect, useReducer, useRef, useState, type ReactNode } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import Link from "@tiptap/extension-link";

import { Button } from "@/components/ui/Button";
import {
  Bold,
  Italic,
  Link2,
  List,
  ListOrdered,
  Redo2,
  Underline as UnderlineIcon,
  Undo2,
} from "@/components/ui/icons";
import { docToText, type RichDoc } from "@/lib/richText";
import { cn } from "@/lib/cn";

interface RichTextEditorProps {
  value: RichDoc;
  onChange: (doc: RichDoc) => void;
  placeholder?: string;
  /** Minimum height utility class for the editing surface. */
  minHeightClass?: string;
  editable?: boolean;
  showToolbar?: boolean;
  ariaLabel?: string;
}

function ToolButton({
  title,
  active,
  disabled,
  onMouseDown,
  children,
}: {
  title: string;
  active?: boolean;
  disabled?: boolean;
  onMouseDown: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      aria-pressed={active || undefined}
      disabled={disabled}
      // mousedown (not click) keeps the editor selection intact.
      onMouseDown={(event) => {
        event.preventDefault();
        onMouseDown();
      }}
      className={cn(
        "inline-flex h-9 min-w-9 items-center justify-center rounded-lg px-2 text-sm font-semibold transition-colors",
        active
          ? "bg-forest-600 text-white"
          : "text-ink-700 hover:bg-paper-100",
        disabled && "cursor-not-allowed opacity-40 hover:bg-transparent",
      )}
    >
      {children}
    </button>
  );
}

export default function RichTextEditor({
  value,
  onChange,
  placeholder = "Start writing…",
  minHeightClass = "min-h-[420px]",
  editable = true,
  showToolbar = true,
  ariaLabel = "Document content",
}: RichTextEditorProps) {
  const [, forceTick] = useReducer((x: number) => x + 1, 0);
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState("");
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const lastEmittedRef = useRef<string>("");

  const editor = useEditor({
    editable,
    extensions: [
      StarterKit,
      Underline,
      Link.configure({ openOnClick: false, autolink: true }),
    ],
    content: value,
    editorProps: {
      attributes: {
        "aria-label": ariaLabel,
        class: "outline-none",
      },
    },
    onUpdate: ({ editor }) => {
      const json = editor.getJSON() as RichDoc;
      lastEmittedRef.current = JSON.stringify(json);
      onChangeRef.current(json);
    },
  });

  // Refresh toolbar states on selection/transaction changes.
  useEffect(() => {
    if (!editor) return;
    const refresh = () => forceTick();
    editor.on("transaction", refresh);
    editor.on("selectionUpdate", refresh);
    return () => {
      editor.off("transaction", refresh);
      editor.off("selectionUpdate", refresh);
    };
  }, [editor]);

  // Keep the editor in sync when the parent replaces the document
  // (initial load, template switch) — without echoing our own edits.
  useEffect(() => {
    if (!editor) return;
    const incoming = JSON.stringify(value);
    if (incoming !== lastEmittedRef.current) {
      editor.commands.setContent(value, false);
      lastEmittedRef.current = incoming;
    }
  }, [editor, value]);

  useEffect(() => {
    editor?.setEditable(editable);
  }, [editor, editable]);

  if (!editor) {
    return <div className={cn("px-5 py-4 font-editor text-[17px] text-ink-400", minHeightClass)}>Loading editor…</div>;
  }

  const applyLink = () => {
    const url = linkUrl.trim();
    if (!url) return;
    const href = /^https?:\/\//i.test(url) ? url : `https://${url}`;
    editor.chain().focus().extendMarkRange("link").setLink({ href }).run();
    setLinkOpen(false);
    setLinkUrl("");
  };

  const isEmpty = docToText(editor.getJSON() as RichDoc).length === 0;

  return (
    <div className="flex h-full flex-col">
      {showToolbar && (
        <div className="relative flex flex-wrap items-center gap-1 border-b border-stone-100 px-3 py-2">
          <ToolButton title="Bold" active={editor.isActive("bold")} disabled={!editable}
            onMouseDown={() => editor.chain().focus().toggleBold().run()}>
            <Bold size={16} />
          </ToolButton>
          <ToolButton title="Italic" active={editor.isActive("italic")} disabled={!editable}
            onMouseDown={() => editor.chain().focus().toggleItalic().run()}>
            <Italic size={16} />
          </ToolButton>
          <ToolButton title="Underline" active={editor.isActive("underline")} disabled={!editable}
            onMouseDown={() => editor.chain().focus().toggleUnderline().run()}>
            <UnderlineIcon size={16} />
          </ToolButton>
          <span className="mx-1 h-6 w-px bg-stone-200" aria-hidden="true" />
          <ToolButton title="Normal text" active={editor.isActive("paragraph")} disabled={!editable}
            onMouseDown={() => editor.chain().focus().setParagraph().run()}>
            ¶ Text
          </ToolButton>
          <ToolButton title="Heading 1" active={editor.isActive("heading", { level: 1 })} disabled={!editable}
            onMouseDown={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}>
            H1
          </ToolButton>
          <ToolButton title="Heading 2" active={editor.isActive("heading", { level: 2 })} disabled={!editable}
            onMouseDown={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}>
            H2
          </ToolButton>
          <ToolButton title="Heading 3" active={editor.isActive("heading", { level: 3 })} disabled={!editable}
            onMouseDown={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}>
            H3
          </ToolButton>
          <span className="mx-1 h-6 w-px bg-stone-200" aria-hidden="true" />
          <ToolButton title="Bullet list" active={editor.isActive("bulletList")} disabled={!editable}
            onMouseDown={() => editor.chain().focus().toggleBulletList().run()}>
            <List size={16} />
          </ToolButton>
          <ToolButton title="Numbered list" active={editor.isActive("orderedList")} disabled={!editable}
            onMouseDown={() => editor.chain().focus().toggleOrderedList().run()}>
            <ListOrdered size={16} />
          </ToolButton>
          <ToolButton title="Add or edit link" active={editor.isActive("link")} disabled={!editable}
            onMouseDown={() => {
              setLinkUrl(editor.getAttributes("link").href ?? "");
              setLinkOpen((o) => !o);
            }}>
            <Link2 size={16} />
          </ToolButton>
          <span className="mx-1 h-6 w-px bg-stone-200" aria-hidden="true" />
          <ToolButton title="Undo" disabled={!editor.can().undo() || !editable}
            onMouseDown={() => editor.chain().focus().undo().run()}>
            <Undo2 size={16} />
          </ToolButton>
          <ToolButton title="Redo" disabled={!editor.can().redo() || !editable}
            onMouseDown={() => editor.chain().focus().redo().run()}>
            <Redo2 size={16} />
          </ToolButton>

          {linkOpen && (
            <div className="absolute left-3 top-full z-20 mt-1 flex w-80 max-w-[calc(100vw-2rem)] items-center gap-2 rounded-xl border border-stone-200 bg-white p-2 shadow-lift">
              <input
                autoFocus
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") applyLink();
                  if (e.key === "Escape") setLinkOpen(false);
                }}
                placeholder="https://example.com"
                aria-label="Link URL"
                className="min-w-0 flex-1 rounded-lg border border-stone-200 px-3 py-2 text-sm text-ink-900 focus:border-forest-400 focus:outline-none"
              />
              <Button size="sm" onClick={applyLink}>Apply</Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  editor.chain().focus().extendMarkRange("link").unsetLink().run();
                  setLinkOpen(false);
                }}
              >
                Remove
              </Button>
            </div>
          )}
        </div>
      )}

      <div className="relative flex-1">
        {isEmpty && editable && (
          <p className="pointer-events-none absolute left-5 top-4 font-editor text-[17px] text-ink-300 sm:left-8 sm:top-6">{placeholder}</p>
        )}
        <EditorContent
          editor={editor}
          className={cn(
            "h-full [&_.ProseMirror]:px-5 [&_.ProseMirror]:py-4 [&_.ProseMirror]:font-editor [&_.ProseMirror]:text-[17px] [&_.ProseMirror]:leading-[1.65] [&_.ProseMirror]:text-ink-900 [&_.ProseMirror]:outline-none sm:[&_.ProseMirror]:px-8 sm:[&_.ProseMirror]:py-6",
            "[&_.ProseMirror_p]:my-2 [&_.ProseMirror_h1]:mb-3 [&_.ProseMirror_h1]:mt-5 [&_.ProseMirror_h1]:font-display [&_.ProseMirror_h1]:text-[26px] [&_.ProseMirror_h1]:font-semibold [&_.ProseMirror_h1]:leading-snug",
            "[&_.ProseMirror_h2]:mb-2 [&_.ProseMirror_h2]:mt-4 [&_.ProseMirror_h2]:font-display [&_.ProseMirror_h2]:text-[21px] [&_.ProseMirror_h2]:font-semibold [&_.ProseMirror_h2]:leading-snug",
            "[&_.ProseMirror_h3]:mb-2 [&_.ProseMirror_h3]:mt-3 [&_.ProseMirror_h3]:font-display [&_.ProseMirror_h3]:text-[17px] [&_.ProseMirror_h3]:font-semibold",
            "[&_.ProseMirror_ul]:my-2 [&_.ProseMirror_ul]:list-disc [&_.ProseMirror_ul]:pl-6 [&_.ProseMirror_ol]:my-2 [&_.ProseMirror_ol]:list-decimal [&_.ProseMirror_ol]:pl-6 [&_.ProseMirror_li]:my-1",
            "[&_.ProseMirror_a]:text-forest-600 [&_.ProseMirror_a]:underline [&_.ProseMirror_blockquote]:border-l-4 [&_.ProseMirror_blockquote]:border-forest-300 [&_.ProseMirror_blockquote]:pl-4 [&_.ProseMirror_blockquote]:text-ink-500",
            minHeightClass,
          )}
        />
      </div>
    </div>
  );
}
