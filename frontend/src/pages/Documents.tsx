import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";

import { useAuth } from "@/auth/AuthContext";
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
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  FileText,
  Files,
  LayoutGrid,
  List,
  MoreVertical,
  PenLine,
  Plus,
  Search,
  Trash2,
} from "@/components/ui/icons";
import {
  ApiError,
  DOCUMENT_TYPE_LABELS,
  documentsApi,
  organizationApi,
  type ArchivedFilter,
  type DocumentOut,
  type DocumentSort,
  type DocumentType,
} from "@/lib/api";
import { docToText } from "@/lib/richText";
import { cn } from "@/lib/cn";

const PAGE_LIMIT = 12;
const TYPE_OPTIONS: Array<{ value: DocumentType | ""; label: string }> = [
  { value: "", label: "All types" },
  ...(Object.entries(DOCUMENT_TYPE_LABELS) as Array<[DocumentType, string]>).map(
    ([value, label]) => ({ value, label }),
  ),
];
const SORT_OPTIONS: Array<{ value: DocumentSort; label: string }> = [
  { value: "updated_desc", label: "Recently modified" },
  { value: "updated_asc", label: "Oldest first" },
  { value: "title", label: "Title (A–Z)" },
  { value: "word_count", label: "Word count" },
];

const TYPE_BADGES: Record<DocumentType, string> = {
  general: "bg-lavender-100 text-lavender-700",
  email: "bg-peach-100 text-peach-600",
  report: "bg-navy-100 text-navy-700",
  essay: "bg-lavender-100 text-lavender-700",
  proposal: "bg-green-50 text-green-700",
  resume: "bg-peach-100 text-peach-600",
  other: "bg-gray-100 text-gray-600",
};

function formatRelative(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return "";
  const diffMs = Date.now() - date.getTime();
  const minutes = Math.floor(diffMs / 60000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days}d ago`;
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

const selectClass =
  "rounded-xl border border-navy-100 bg-white px-3 py-2.5 text-sm font-medium text-navy-900 focus:border-peach-400 focus:outline-none focus:ring-2 focus:ring-peach-100";

export default function Documents() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [items, setItems] = useState<DocumentOut[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<DocumentType | "">("");
  const [sort, setSort] = useState<DocumentSort>("updated_desc");
  const [archivedMode, setArchivedMode] = useState<ArchivedFilter>("active");
  const [view, setView] = useState<"grid" | "list">("grid");

  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [renameTarget, setRenameTarget] = useState<DocumentOut | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<DocumentOut | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const copiedTimer = useRef<number | undefined>(undefined);

  // Organisation default document type for new documents (Phase 6
  // preference). Loaded once, non-fatally: users without an organisation
  // (or any failure) keep the "general" default.
  const [defaultDocType, setDefaultDocType] = useState<DocumentType>("general");
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const org = await organizationApi.getMy();
        if (!cancelled) setDefaultDocType(org.default_document_type);
      } catch {
        /* keep "general" */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Debounced search.
  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(searchInput.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await documentsApi.list({
        q: search || undefined,
        documentType: typeFilter || undefined,
        sort,
        archived: archivedMode,
        page,
        limit: PAGE_LIMIT,
      });
      setItems(data.items);
      setTotal(data.total);
      if (data.items.length === 0 && data.total > 0 && page > 1) setPage(page - 1);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "We couldn't load your documents. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  }, [search, typeFilter, sort, archivedMode, page]);

  useEffect(() => {
    void load();
  }, [load]);

  // Reset to first page whenever the filters change.
  useEffect(() => {
    setPage(1);
  }, [search, typeFilter, sort, archivedMode]);

  if (!user) return null;

  const pages = Math.max(1, Math.ceil(total / PAGE_LIMIT));
  const hasFilters = Boolean(search || typeFilter || archivedMode !== "active");

  const clearFilters = () => {
    setSearchInput("");
    setSearch("");
    setTypeFilter("");
    setArchivedMode("active");
  };

  const createDocument = async () => {
    try {
      const created = await documentsApi.create({ document_type: defaultDocType });
      navigate(`/app/documents/${created.id}`);
    } catch {
      setError("We couldn't create a new document. Please try again.");
    }
  };

  const copyContent = async (doc: DocumentOut) => {
    setOpenMenuId(null);
    try {
      const detail = await documentsApi.get(doc.id);
      const text = docToText(detail.content ?? undefined);
      await navigator.clipboard.writeText(text);
      setCopiedId(doc.id);
      window.clearTimeout(copiedTimer.current);
      copiedTimer.current = window.setTimeout(() => setCopiedId(null), 2000);
    } catch {
      setError("We couldn't copy that document's content. Please try again.");
    }
  };

  const runAction = async (doc: DocumentOut, action: () => Promise<void>) => {
    setBusyId(doc.id);
    setOpenMenuId(null);
    try {
      await action();
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "That action failed. Please try again.");
    } finally {
      setBusyId(null);
    }
  };

  const saveRename = async () => {
    if (!renameTarget) return;
    const title = renameValue.trim();
    if (title.length < 1) return;
    await runAction(renameTarget, async () => {
      await documentsApi.update(renameTarget.id, { title });
      setRenameTarget(null);
    });
  };

  const menuButton = (doc: DocumentOut) => (
    <div className="relative shrink-0">
      <button
        type="button"
        aria-label={`Actions for ${doc.title}`}
        aria-haspopup="menu"
        aria-expanded={openMenuId === doc.id}
        onClick={(e) => {
          e.stopPropagation();
          setOpenMenuId((current) => (current === doc.id ? null : doc.id));
        }}
        className="rounded-lg p-2 text-gray-500 transition-colors hover:bg-navy-50 hover:text-navy-900"
      >
        <MoreVertical size={18} />
      </button>
      {openMenuId === doc.id && (
        <>
          <button
            type="button"
            aria-label="Close menu"
            className="fixed inset-0 z-30 cursor-default"
            onClick={() => setOpenMenuId(null)}
          />
          <div
            role="menu"
            className="absolute right-0 z-40 mt-1 w-52 overflow-hidden rounded-2xl border border-navy-100 bg-white py-1.5 shadow-card-hover"
          >
            <MenuItem
              icon={<PenLine size={16} />}
              label="Open"
              onClick={() => navigate(`/app/documents/${doc.id}`)}
            />
            <MenuItem
              icon={<Files size={16} />}
              label="Duplicate"
              onClick={() =>
                void runAction(doc, async () => {
                  await documentsApi.duplicate(doc.id);
                })
              }
            />
            <MenuItem
              icon={copiedId === doc.id ? <Check size={16} /> : <Copy size={16} />}
              label={copiedId === doc.id ? "Copied!" : "Copy content"}
              onClick={() => void copyContent(doc)}
            />
            <MenuItem
              icon={<PenLine size={16} />}
              label="Rename"
              onClick={() => {
                setRenameTarget(doc);
                setRenameValue(doc.title);
                setOpenMenuId(null);
              }}
            />
            <MenuItem
              icon={<Archive size={16} />}
              label={doc.is_archived ? "Restore from archive" : "Move to archive"}
              onClick={() =>
                void runAction(doc, async () => {
                  await documentsApi.update(doc.id, { is_archived: !doc.is_archived });
                })
              }
            />
            <div className="my-1.5 h-px bg-gray-100" />
            <MenuItem
              danger
              icon={<Trash2 size={16} />}
              label="Delete"
              onClick={() => {
                setDeleteTarget(doc);
                setOpenMenuId(null);
              }}
            />
          </div>
        </>
      )}
    </div>
  );

  const typeBadge = (doc: DocumentOut) => (
    <span
      className={cn(
        "rounded-full px-2.5 py-1 text-[11px] font-semibold",
        TYPE_BADGES[doc.document_type],
      )}
    >
      {DOCUMENT_TYPE_LABELS[doc.document_type]}
    </span>
  );

  return (
    <AppShell
      title="My Documents"
      subtitle="Create, organise and revisit your writing"
      navItems={getAppNavItems(isAdminRole(user.role))}
      userName={user.full_name}
      userRoleLabel={practicalRoleLabel(user.role)}
      workspaceName="WriteWise Workspace"
      onLogout={() => void logout()}
    >
      <div className="mx-auto max-w-6xl space-y-5 px-4 py-6 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-semibold text-navy-900">My Documents</h2>
            <p className="mt-1 text-sm text-gray-500">
              {total} {total === 1 ? "document" : "documents"}
              {archivedMode === "archived" ? " in archive" : ""}
            </p>
          </div>
          <Button onClick={() => void createDocument()}>
            <Plus size={16} /> New Document
          </Button>
        </div>

        {/* Controls */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative min-w-52 flex-1 sm:max-w-xs">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">
              <Search size={16} />
            </span>
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search title or content…"
              aria-label="Search documents"
              className="w-full rounded-xl border border-navy-100 bg-white py-2.5 pl-9 pr-3 text-sm text-navy-900 placeholder:text-gray-400 focus:border-peach-400 focus:outline-none focus:ring-2 focus:ring-peach-100"
            />
          </div>
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as DocumentType | "")}
            aria-label="Filter by document type"
            className={selectClass}
          >
            {TYPE_OPTIONS.map((option) => (
              <option key={option.value || "all"} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as DocumentSort)}
            aria-label="Sort documents"
            className={selectClass}
          >
            {SORT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <div className="inline-flex rounded-full bg-white p-1 shadow-sm ring-1 ring-navy-100" role="group" aria-label="Archive filter">
            {(["active", "archived", "all"] as ArchivedFilter[]).map((mode) => (
              <button
                key={mode}
                type="button"
                aria-pressed={archivedMode === mode}
                onClick={() => setArchivedMode(mode)}
                className={cn(
                  "rounded-full px-3 py-1.5 text-xs font-semibold capitalize transition-colors",
                  archivedMode === mode ? "bg-navy-900 text-white" : "text-gray-500 hover:text-navy-900",
                )}
              >
                {mode === "active" ? "Active" : mode === "archived" ? "Archived" : "All"}
              </button>
            ))}
          </div>
          <div className="ml-auto inline-flex rounded-xl bg-white p-1 ring-1 ring-navy-100" role="group" aria-label="View mode">
            <button
              type="button"
              aria-label="Grid view"
              aria-pressed={view === "grid"}
              onClick={() => setView("grid")}
              className={cn("rounded-lg p-2 transition-colors", view === "grid" ? "bg-navy-900 text-white" : "text-gray-500 hover:text-navy-900")}
            >
              <LayoutGrid size={16} />
            </button>
            <button
              type="button"
              aria-label="List view"
              aria-pressed={view === "list"}
              onClick={() => setView("list")}
              className={cn("rounded-lg p-2 transition-colors", view === "list" ? "bg-navy-900 text-white" : "text-gray-500 hover:text-navy-900")}
            >
              <List size={16} />
            </button>
          </div>
        </div>

        {error && (
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
            <span>{error}</span>
            <Button variant="secondary" size="sm" onClick={() => void load()}>
              Retry
            </Button>
          </div>
        )}

        {loading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true" aria-label="Loading documents">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="animate-pulse rounded-3xl border border-navy-100 bg-white p-5">
                <div className="h-5 w-32 rounded-full bg-navy-100" />
                <div className="mt-4 h-4 w-3/4 rounded bg-navy-100" />
                <div className="mt-2 h-3 w-full rounded bg-navy-50" />
                <div className="mt-2 h-3 w-5/6 rounded bg-navy-50" />
                <div className="mt-5 h-3 w-24 rounded bg-navy-100" />
              </div>
            ))}
          </div>
        ) : items.length === 0 ? (
          <Card className="flex flex-col items-center gap-4 px-6 py-14 text-center">
            <span className="inline-flex h-16 w-16 items-center justify-center rounded-full bg-lavender-100 text-lavender-600">
              <FileText size={28} />
            </span>
            {hasFilters ? (
              <>
                <div>
                  <p className="font-display text-lg font-semibold text-navy-900">No documents match your filters</p>
                  <p className="mt-1 text-sm text-gray-500">Try a different search term, type, or archive filter.</p>
                </div>
                <Button variant="secondary" onClick={clearFilters}>Clear filters</Button>
              </>
            ) : (
              <>
                <div>
                  <p className="font-display text-lg font-semibold text-navy-900">
                    {archivedMode === "archived" ? "Nothing archived yet" : "No documents yet"}
                  </p>
                  <p className="mt-1 max-w-sm text-sm text-gray-500">
                    {archivedMode === "archived"
                      ? "Documents you move to the archive will appear here."
                      : "Create your first document, or start from a template in the Templates library."}
                  </p>
                </div>
                {archivedMode !== "archived" && (
                  <div className="flex flex-wrap justify-center gap-2">
                    <Button onClick={() => void createDocument()}>
                      <Plus size={16} /> Create your first document
                    </Button>
                    <Button variant="secondary" onClick={() => navigate("/app/templates")}>
                      Browse templates
                    </Button>
                  </div>
                )}
              </>
            )}
          </Card>
        ) : view === "grid" ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((doc) => (
              <Card
                key={doc.id}
                className={cn(
                  "group flex cursor-pointer flex-col p-5 transition-shadow hover:shadow-card-hover",
                  busyId === doc.id && "pointer-events-none opacity-60",
                )}
              >
                <div className="flex items-start justify-between gap-2" onClick={() => navigate(`/app/documents/${doc.id}`)}>
                  {typeBadge(doc)}
                  {menuButton(doc)}
                </div>
                <button
                  type="button"
                  className="mt-3 text-left"
                  onClick={() => navigate(`/app/documents/${doc.id}`)}
                >
                  <h3 className="truncate font-display text-base font-semibold text-navy-900">{doc.title}</h3>
                  <p className="mt-1.5 line-clamp-3 min-h-15 text-sm leading-relaxed text-gray-500">
                    {doc.preview || "No content yet — click to start writing."}
                  </p>
                </button>
                <div className="mt-auto flex items-center gap-3 pt-4 text-xs text-gray-400">
                  <span className="inline-flex items-center gap-1">
                    <Clock size={12} /> {formatRelative(doc.updated_at)}
                  </span>
                  <span>{doc.word_count} words</span>
                  {copiedId === doc.id && <span className="font-semibold text-green-600">Copied!</span>}
                </div>
              </Card>
            ))}
          </div>
        ) : (
          <Card className="divide-y divide-gray-100">
            {items.map((doc) => (
              <div
                key={doc.id}
                className={cn(
                  "flex items-center gap-4 px-5 py-4 transition-colors hover:bg-cream-50",
                  busyId === doc.id && "pointer-events-none opacity-60",
                )}
              >
                <button
                  type="button"
                  className="flex min-w-0 flex-1 items-center gap-4 text-left"
                  onClick={() => navigate(`/app/documents/${doc.id}`)}
                >
                  <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-navy-50 text-navy-700">
                    <FileText size={19} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <span className="truncate font-display text-[15px] font-semibold text-navy-900">{doc.title}</span>
                      {typeBadge(doc)}
                    </span>
                    <span className="mt-0.5 block truncate text-sm text-gray-500">
                      {doc.preview || "No content yet"}
                    </span>
                  </span>
                </button>
                <span className="hidden shrink-0 text-xs text-gray-400 sm:block">{doc.word_count} words</span>
                <span className="hidden shrink-0 items-center gap-1 text-xs text-gray-400 md:inline-flex">
                  <Clock size={12} /> {formatRelative(doc.updated_at)}
                </span>
                {menuButton(doc)}
              </div>
            ))}
          </Card>
        )}

        {pages > 1 && (
          <div className="flex items-center justify-between pt-1">
            <p className="text-sm text-gray-500">
              Page {page} of {pages} · {total} documents
            </p>
            <div className="flex gap-2">
              <Button variant="secondary" size="sm" disabled={page <= 1 || loading} onClick={() => setPage((p) => p - 1)}>
                <ChevronLeft size={16} /> Previous
              </Button>
              <Button variant="secondary" size="sm" disabled={page >= pages || loading} onClick={() => setPage((p) => p + 1)}>
                Next <ChevronRight size={16} />
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Rename modal */}
      {renameTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/50 px-4" role="dialog" aria-modal="true" aria-label="Rename document">
          <Card className="w-full max-w-md p-6 shadow-card-hover">
            <h3 className="font-display text-lg font-semibold text-navy-900">Rename document</h3>
            <input
              autoFocus
              value={renameValue}
              onChange={(e) => setRenameValue(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") void saveRename();
                if (e.key === "Escape") setRenameTarget(null);
              }}
              maxLength={300}
              aria-label="Document title"
              className="mt-4 w-full rounded-xl border border-navy-100 px-3.5 py-2.5 text-sm text-navy-900 focus:border-peach-400 focus:outline-none focus:ring-2 focus:ring-peach-100"
            />
            <div className="mt-5 flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setRenameTarget(null)}>Cancel</Button>
              <Button disabled={busyId === renameTarget.id || renameValue.trim().length === 0} onClick={() => void saveRename()}>
                Save title
              </Button>
            </div>
          </Card>
        </div>
      )}

      {/* Delete confirmation */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/50 px-4" role="dialog" aria-modal="true" aria-label="Delete document">
          <Card className="w-full max-w-md p-6 shadow-card-hover">
            <h3 className="font-display text-lg font-semibold text-navy-900">Delete this document?</h3>
            <p className="mt-2 text-sm leading-relaxed text-gray-500">
              “{deleteTarget.title}” will be permanently deleted. This cannot be undone.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setDeleteTarget(null)}>Cancel</Button>
              <Button
                variant="danger"
                disabled={busyId === deleteTarget.id}
                onClick={() =>
                  void runAction(deleteTarget, async () => {
                    await documentsApi.remove(deleteTarget.id);
                    setDeleteTarget(null);
                  })
                }
              >
                <Trash2 size={16} /> Delete permanently
              </Button>
            </div>
          </Card>
        </div>
      )}
    </AppShell>
  );
}

function MenuItem({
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
