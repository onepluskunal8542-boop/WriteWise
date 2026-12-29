import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

import { useAuth } from "@/auth/AuthContext";
import RichTextEditor from "@/components/editor/RichTextEditor";
import { AppShell } from "@/components/layout/AppShell";
import {
  getAppNavItems,
  isAdminRole,
  practicalRoleLabel,
} from "@/components/layout/navItems";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import {
  Archive,
  ArrowLeft,
  Check,
  Copy,
  Files,
  MoreVertical,
  Sparkles,
  Trash2,
} from "@/components/ui/icons";
import {
  ApiError,
  DOCUMENT_TYPE_LABELS,
  documentsApi,
  type DocumentDetail,
  type DocumentType,
} from "@/lib/api";
import { countWords, docToText, EMPTY_DOC, type RichDoc } from "@/lib/richText";
import { cn } from "@/lib/cn";

type SaveState = "loading" | "idle" | "dirty" | "saving" | "saved" | "failed" | "conflict";

interface Draft {
  title: string;
  content: RichDoc;
  documentType: DocumentType;
}

function formatSavedTime(date: Date): string {
  return date.toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
}

export default function DocumentEditor() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();

  const [saveState, setSaveState] = useState<SaveState>("loading");
  const [loadError, setLoadError] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState<RichDoc>(EMPTY_DOC);
  const [docType, setDocType] = useState<DocumentType>("general");
  const [isArchived, setIsArchived] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busyAction, setBusyAction] = useState(false);
  const [copied, setCopied] = useState(false);

  const serverRef = useRef<DocumentDetail | null>(null);
  const draftRef = useRef<Draft>({ title: "", content: EMPTY_DOC, documentType: "general" });
  const saveTimer = useRef<number | undefined>(undefined);
  const savingRef = useRef(false);
  const deletedRef = useRef(false);

  const words = countWords(docToText(content));
  const plainText = docToText(content);

  const applyServerDoc = useCallback((doc: DocumentDetail) => {
    serverRef.current = doc;
    draftRef.current = {
      title: doc.title,
      content: (doc.content as RichDoc) ?? EMPTY_DOC,
      documentType: doc.document_type,
    };
    setTitle(doc.title);
    setContent((doc.content as RichDoc) ?? EMPTY_DOC);
    setDocType(doc.document_type);
    setIsArchived(doc.is_archived);
    setLastSavedAt(new Date(doc.updated_at));
  }, []);

  // Initial load.
  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    void (async () => {
      try {
        const doc = await documentsApi.get(id);
        if (cancelled) return;
        applyServerDoc(doc);
        setSaveState("idle");
      } catch (err) {
        if (cancelled) return;
        setLoadError(
          err instanceof ApiError && err.status === 404
            ? "This document doesn't exist or you don't have access to it."
            : "We couldn't load this document. Please try again.",
        );
        setSaveState("idle");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [id, applyServerDoc]);

  const saveNow = useCallback(
    async (opts?: { force?: boolean }): Promise<boolean> => {
      const server = serverRef.current;
      if (!server || deletedRef.current || savingRef.current) return false;
      const draft = draftRef.current;
      const payload = {
        title: draft.title.trim() || "Untitled document",
        document_type: draft.documentType,
        content: draft.content,
        ...(opts?.force ? {} : { version: server.version }),
      };
      const snapshot = JSON.stringify({
        title: payload.title,
        document_type: payload.document_type,
        content: payload.content,
      });
      savingRef.current = true;
      setSaveState("saving");
      try {
        const updated = await documentsApi.update(server.id, payload);
        serverRef.current = updated;
        setIsArchived(updated.is_archived);
        setLastSavedAt(new Date(updated.updated_at));
        const current = JSON.stringify({
          title: draftRef.current.title.trim() || "Untitled document",
          document_type: draftRef.current.documentType,
          content: draftRef.current.content,
        });
        if (current === snapshot) {
          setSaveState("saved");
        } else {
          // Edited while saving — persist again shortly.
          setSaveState("dirty");
          window.clearTimeout(saveTimer.current);
          saveTimer.current = window.setTimeout(() => void saveNow(), 400);
        }
        return true;
      } catch (err) {
        if (err instanceof ApiError && err.status === 409 && !opts?.force) {
          setSaveState("conflict");
        } else {
          setSaveState("failed");
        }
        return false;
      } finally {
        savingRef.current = false;
      }
    },
    [],
  );

  const scheduleSave = useCallback(() => {
    if (deletedRef.current) return;
    setSaveState((prev) => (prev === "saving" ? prev : "dirty"));
    window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => void saveNow(), 1200);
  }, [saveNow]);

  // Warn before leaving with unsaved changes.
  const hasUnsaved = saveState === "dirty" || saveState === "failed" || saveState === "conflict";
  useEffect(() => {
    if (!hasUnsaved) return;
    const handler = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [hasUnsaved]);

  if (!user) return null;

  const handleBack = async () => {
    if (saveState === "failed" || saveState === "conflict") {
      const leave = window.confirm(
        "This document has changes that couldn't be saved. Leave without saving them?",
      );
      if (!leave) return;
    } else if (saveState === "dirty") {
      window.clearTimeout(saveTimer.current);
      await saveNow();
    }
    navigate("/app/documents");
  };

  const improveWithAi = async () => {
    const server = serverRef.current;
    if (!server) return;
    window.clearTimeout(saveTimer.current);
    if (saveState === "conflict") return; // resolve the conflict banner first
    if (saveState === "dirty") {
      await saveNow();
    } else if (saveState === "failed") {
      const ok = await saveNow({ force: true });
      if (!ok) return;
    }
    navigate(`/app/write?documentId=${server.id}`);
  };

  const copyContent = async () => {
    try {
      await navigator.clipboard.writeText(plainText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard unavailable — selection copy still works manually */
    }
    setMenuOpen(false);
  };

  const reloadLatest = async () => {
    const server = serverRef.current;
    if (!server) return;
    try {
      const fresh = await documentsApi.get(server.id);
      applyServerDoc(fresh);
      setSaveState("idle");
    } catch {
      setSaveState("conflict");
    }
  };

  const toggleArchive = async () => {
    const server = serverRef.current;
    if (!server || busyAction) return;
    setBusyAction(true);
    setMenuOpen(false);
    try {
      const updated = await documentsApi.update(server.id, {
        is_archived: !server.is_archived,
        version: server.version,
      });
      serverRef.current = updated;
      setIsArchived(updated.is_archived);
    } catch {
      /* surfaced via save state on next autosave */
    } finally {
      setBusyAction(false);
    }
  };

  const duplicate = async () => {
    const server = serverRef.current;
    if (!server || busyAction) return;
    setBusyAction(true);
    setMenuOpen(false);
    try {
      const copy = await documentsApi.duplicate(server.id);
      navigate(`/app/documents/${copy.id}`);
    } catch {
      setBusyAction(false);
    }
  };

  const confirmDeleteNow = async () => {
    const server = serverRef.current;
    if (!server || busyAction) return;
    setBusyAction(true);
    deletedRef.current = true;
    window.clearTimeout(saveTimer.current);
    try {
      await documentsApi.remove(server.id);
      navigate("/app/documents");
    } catch {
      deletedRef.current = false;
      setBusyAction(false);
      setConfirmDelete(false);
    }
  };

  const statusPill = () => {
    switch (saveState) {
      case "saving":
        return (
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-peach-600">
            <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-peach-200 border-t-peach-500" />
            Saving…
          </span>
        );
      case "saved":
        return (
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-green-600">
            <Check size={14} /> Saved
          </span>
        );
      case "dirty":
        return <span className="text-xs font-medium text-gray-500">Unsaved changes</span>;
      case "failed":
        return (
          <span className="inline-flex items-center gap-2 text-xs font-medium text-red-600">
            Save failed
            <button type="button" onClick={() => void saveNow()} className="font-semibold underline underline-offset-2 hover:text-red-700">
              Retry
            </button>
          </span>
        );
      case "conflict":
        return <span className="text-xs font-medium text-amber-600">Changed elsewhere</span>;
      default:
        return <span className="text-xs font-medium text-gray-400">{isArchived ? "Archived" : "All changes saved"}</span>;
    }
  };

  return (
    <AppShell
      title={title || "Document Editor"}
      subtitle="Document editor"
      navItems={getAppNavItems(isAdminRole(user.role))}
      userName={user.full_name}
      userRoleLabel={practicalRoleLabel(user.role)}
      workspaceName="WriteWise Workspace"
      onLogout={() => void logout()}
    >
      <div className="mx-auto max-w-5xl space-y-4 px-4 py-6 sm:px-6 lg:px-8">
        {loadError ? (
          <Card className="px-6 py-14 text-center">
            <p className="font-display text-lg font-semibold text-navy-900">{loadError}</p>
            <Button variant="secondary" className="mt-5" onClick={() => navigate("/app/documents")}>
              <ArrowLeft size={16} /> Back to documents
            </Button>
          </Card>
        ) : saveState === "loading" && !serverRef.current ? (
          <div className="space-y-4" aria-busy="true" aria-label="Loading document">
            <div className="animate-pulse rounded-3xl border border-navy-100 bg-white p-5">
              <div className="h-7 w-64 rounded-lg bg-navy-100" />
              <div className="mt-3 h-4 w-40 rounded bg-navy-50" />
            </div>
            <div className="min-h-[420px] animate-pulse rounded-3xl border border-navy-100 bg-white" />
          </div>
        ) : (
          <>
            {/* Toolbar */}
            <Card className="px-4 py-3 sm:px-5">
              <div className="flex flex-wrap items-center gap-3">
                <Button variant="ghost" size="sm" onClick={() => void handleBack()}>
                  <ArrowLeft size={16} /> <span className="hidden sm:inline">Documents</span>
                </Button>
                <input
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    draftRef.current.title = e.target.value;
                    scheduleSave();
                  }}
                  placeholder="Untitled document"
                  aria-label="Document title"
                  className="min-w-40 flex-1 rounded-lg bg-transparent px-2 py-1.5 font-display text-lg font-semibold text-navy-900 placeholder:text-gray-400 focus:bg-cream-50 focus:outline-none focus:ring-2 focus:ring-peach-100"
                />
                <div className="flex items-center gap-3">
                  {statusPill()}
                  <span className="hidden text-xs tabular-nums text-gray-500 sm:inline">
                    {words} words · {plainText.length} chars
                  </span>
                </div>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-3 border-t border-gray-100 pt-2.5">
                <label className="inline-flex items-center gap-2 text-xs font-medium text-gray-500">
                  Type
                  <select
                    value={docType}
                    onChange={(e) => {
                      const next = e.target.value as DocumentType;
                      setDocType(next);
                      draftRef.current.documentType = next;
                      scheduleSave();
                    }}
                    aria-label="Document type"
                    className="rounded-lg border border-navy-100 bg-white px-2 py-1.5 text-xs font-semibold text-navy-900 focus:border-peach-400 focus:outline-none"
                  >
                    {Object.entries(DOCUMENT_TYPE_LABELS).map(([value, label]) => (
                      <option key={value} value={value}>{label}</option>
                    ))}
                  </select>
                </label>
                {lastSavedAt && (
                  <span className="text-xs text-gray-400">
                    Last saved {formatSavedTime(lastSavedAt)}
                  </span>
                )}
                {isArchived && (
                  <span className="rounded-full bg-cream px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-gray-500">
                    Archived
                  </span>
                )}
                <div className="relative ml-auto flex items-center gap-2">
                  <Button variant="secondary" size="sm" onClick={() => void copyContent()}>
                    {copied ? <Check size={15} /> : <Copy size={15} />}
                    <span className="hidden sm:inline">{copied ? "Copied!" : "Copy content"}</span>
                  </Button>
                  <Button size="sm" onClick={() => void improveWithAi()} disabled={saveState === "conflict"}>
                    <Sparkles size={15} /> Improve with AI
                  </Button>
                  <button
                    type="button"
                    aria-label="More actions"
                    aria-haspopup="menu"
                    aria-expanded={menuOpen}
                    onClick={() => setMenuOpen((o) => !o)}
                    className="rounded-lg p-2 text-gray-500 transition-colors hover:bg-navy-50 hover:text-navy-900"
                  >
                    <MoreVertical size={18} />
                  </button>
                  {menuOpen && (
                    <>
                      <button
                        type="button"
                        aria-label="Close menu"
                        className="fixed inset-0 z-30 cursor-default"
                        onClick={() => setMenuOpen(false)}
                      />
                      <div role="menu" className="absolute right-0 top-full z-40 mt-1 w-56 overflow-hidden rounded-2xl border border-navy-100 bg-white py-1.5 shadow-card-hover">
                        <MenuRow icon={<Files size={16} />} label="Duplicate document" onClick={() => void duplicate()} />
                        <MenuRow
                          icon={<Archive size={16} />}
                          label={isArchived ? "Restore from archive" : "Move to archive"}
                          onClick={() => void toggleArchive()}
                        />
                        <div className="my-1.5 h-px bg-gray-100" />
                        <MenuRow
                          danger
                          icon={<Trash2 size={16} />}
                          label="Delete document"
                          onClick={() => {
                            setMenuOpen(false);
                            setConfirmDelete(true);
                          }}
                        />
                      </div>
                    </>
                  )}
                </div>
              </div>
            </Card>

            {saveState === "conflict" && (
              <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-navy-900" role="alert">
                <p className="min-w-0 flex-1">
                  This document was changed in another tab or window. Your edits here are
                  preserved — reload the latest version, or overwrite it with yours.
                </p>
                <div className="flex gap-2">
                  <Button variant="secondary" size="sm" onClick={() => void reloadLatest()}>
                    Reload latest
                  </Button>
                  <Button size="sm" onClick={() => void saveNow({ force: true })}>
                    Overwrite with mine
                  </Button>
                </div>
              </div>
            )}

            {saveState === "failed" && (
              <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
                Saving failed — check your connection and use <strong>Retry</strong> in the
                toolbar. Your writing is still here and hasn't been lost.
              </div>
            )}

            {/* Writing surface */}
            <Card className="overflow-hidden">
              <RichTextEditor
                value={content}
                onChange={(next) => {
                  setContent(next);
                  draftRef.current.content = next;
                  scheduleSave();
                }}
                placeholder="Start writing… Use the toolbar for headings, lists and links."
                ariaLabel="Document content"
              />
            </Card>
          </>
        )}
      </div>

      {confirmDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/50 px-4" role="dialog" aria-modal="true" aria-label="Delete document">
          <Card className="w-full max-w-md p-6 shadow-card-hover">
            <h3 className="font-display text-lg font-semibold text-navy-900">Delete this document?</h3>
            <p className="mt-2 text-sm leading-relaxed text-gray-500">
              “{title || "Untitled document"}” will be permanently deleted, including any
              unsaved changes. This cannot be undone.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setConfirmDelete(false)}>Cancel</Button>
              <Button variant="danger" disabled={busyAction} onClick={() => void confirmDeleteNow()}>
                <Trash2 size={16} /> Delete permanently
              </Button>
            </div>
          </Card>
        </div>
      )}
    </AppShell>
  );
}

function MenuRow({
  icon,
  label,
  danger,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  danger?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      role="menuitem"
      onClick={onClick}
      className={cn(
        "flex w-full items-center gap-2.5 px-4 py-2 text-left text-sm font-medium transition-colors",
        danger ? "text-red-600 hover:bg-red-50" : "text-navy-800 hover:bg-cream-50",
      )}
    >
      <span className={danger ? "text-red-500" : "text-gray-400"}>{icon}</span>
      {label}
    </button>
  );
}
