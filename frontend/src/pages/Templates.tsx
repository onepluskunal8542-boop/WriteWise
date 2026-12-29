import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";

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
  Clock,
  Eye,
  FileText,
  PenLine,
  Plus,
  Search,
  Sparkles,
  Star,
  Trash2,
  X,
} from "@/components/ui/icons";
import {
  ApiError,
  CATEGORY_LABELS,
  templatesApi,
  type TemplateCategory,
  type TemplateOut,
} from "@/lib/api";
import { EMPTY_DOC, type RichDoc } from "@/lib/richText";
import { cn } from "@/lib/cn";

const RECENT_KEY = "ww-recent-templates";
const CATEGORIES = Object.keys(CATEGORY_LABELS) as TemplateCategory[];

const CATEGORY_BADGES: Record<TemplateCategory, string> = {
  professional_emails: "bg-peach-100 text-peach-600",
  business_reports: "bg-navy-100 text-navy-700",
  academic_writing: "bg-lavender-100 text-lavender-700",
  job_applications: "bg-green-50 text-green-700",
  proposals: "bg-peach-100 text-peach-600",
  general_communication: "bg-gray-100 text-gray-600",
};

type Tab =
  | { kind: "all" }
  | { kind: "category"; value: TemplateCategory }
  | { kind: "mine" };

function loadRecents(): string[] {
  try {
    const raw = window.localStorage.getItem(RECENT_KEY);
    const parsed = raw ? (JSON.parse(raw) as string[]) : [];
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}

function rememberRecent(id: string) {
  try {
    const next = [id, ...loadRecents().filter((x) => x !== id)].slice(0, 8);
    window.localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  } catch {
    /* storage unavailable — recents are a convenience, not critical */
  }
}

export default function Templates() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [items, setItems] = useState<TemplateOut[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState<Tab>({ kind: "all" });
  const [recents, setRecents] = useState<string[]>(() => loadRecents());

  const [preview, setPreview] = useState<TemplateOut | null>(null);
  const [editorTarget, setEditorTarget] = useState<TemplateOut | "new" | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<TemplateOut | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(searchInput.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await templatesApi.list({
        q: search || undefined,
        category: tab.kind === "category" ? tab.value : undefined,
        scope: tab.kind === "mine" ? "mine" : "all",
      });
      setItems(data);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "We couldn't load templates. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  }, [search, tab]);

  useEffect(() => {
    void load();
  }, [load]);

  const isDefaultView = tab.kind === "all" && !search;
  const featured = useMemo(
    () => (isDefaultView ? items.filter((t) => t.is_system && t.featured) : []),
    [items, isDefaultView],
  );
  const recentTemplates = useMemo(() => {
    if (!isDefaultView) return [];
    const byId = new Map(items.map((t) => [t.id, t]));
    return recents.map((id) => byId.get(id)).filter((t): t is TemplateOut => Boolean(t));
  }, [items, recents, isDefaultView]);
  const personal = useMemo(() => items.filter((t) => !t.is_system), [items]);

  if (!user) return null;

  const useTemplate = async (template: TemplateOut) => {
    setBusyId(template.id);
    setPreview(null);
    try {
      const created = await templatesApi.use(template.id);
      rememberRecent(template.id);
      setRecents(loadRecents());
      navigate(`/app/documents/${created.id}`);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "We couldn't create a document from that template.",
      );
      setBusyId(null);
    }
  };

  const savePersonal = async (payload: {
    title: string;
    description: string;
    category: TemplateCategory;
    content: RichDoc;
  }) => {
    if (editorTarget === "new") {
      await templatesApi.create(payload);
      setNotice("Your template was created.");
    } else if (editorTarget) {
      await templatesApi.update(editorTarget.id, payload);
      setNotice("Your template was updated.");
    }
    setEditorTarget(null);
    await load();
  };

  const tabButtonClass = (active: boolean) =>
    cn(
      "rounded-full px-3.5 py-2 text-xs font-semibold transition-colors",
      active ? "bg-navy-900 text-white" : "bg-white text-navy-800 ring-1 ring-navy-100 hover:bg-cream-50",
    );

  const templateCard = (template: TemplateOut) => (
    <Card
      key={template.id}
      className={cn(
        "flex flex-col p-5 transition-shadow hover:shadow-card-hover",
        busyId === template.id && "pointer-events-none opacity-60",
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <span className={cn("rounded-full px-2.5 py-1 text-[11px] font-semibold", CATEGORY_BADGES[template.category])}>
          {CATEGORY_LABELS[template.category]}
        </span>
        <div className="flex items-center gap-1">
          {template.featured && (
            <span className="inline-flex items-center gap-1 rounded-full bg-peach-100 px-2 py-1 text-[11px] font-semibold text-peach-600">
              <Star size={11} /> Featured
            </span>
          )}
          {!template.is_system && (
            <>
              <button
                type="button"
                aria-label={`Edit ${template.title}`}
                title="Edit template"
                onClick={() => setEditorTarget(template)}
                className="rounded-lg p-1.5 text-gray-400 transition-colors hover:bg-navy-50 hover:text-navy-900"
              >
                <PenLine size={15} />
              </button>
              <button
                type="button"
                aria-label={`Delete ${template.title}`}
                title="Delete template"
                onClick={() => setDeleteTarget(template)}
                className="rounded-lg p-1.5 text-gray-400 transition-colors hover:bg-red-50 hover:text-red-600"
              >
                <Trash2 size={15} />
              </button>
            </>
          )}
        </div>
      </div>
      <h3 className="mt-3 font-display text-base font-semibold text-navy-900">{template.title}</h3>
      <p className="mt-1 line-clamp-2 text-sm text-gray-500">{template.description}</p>
      <p className="mt-3 line-clamp-4 flex-1 whitespace-pre-line text-[13px] leading-relaxed text-gray-400">
        {template.preview || "No preview available."}
      </p>
      <div className="mt-4 flex items-center gap-2 border-t border-gray-100 pt-4">
        <Button variant="secondary" size="sm" onClick={() => setPreview(template)}>
          <Eye size={15} /> Preview
        </Button>
        <Button size="sm" className="ml-auto" disabled={busyId === template.id} onClick={() => void useTemplate(template)}>
          Use Template
        </Button>
      </div>
    </Card>
  );

  return (
    <AppShell
      title="Templates"
      subtitle="Start from a proven structure, then make it yours"
      navItems={getAppNavItems(isAdminRole(user.role))}
      userName={user.full_name}
      userRoleLabel={practicalRoleLabel(user.role)}
      workspaceName="WriteWise Workspace"
      onLogout={() => void logout()}
    >
      <div className="mx-auto max-w-6xl space-y-5 px-4 py-6 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-semibold text-navy-900">Templates Library</h2>
            <p className="mt-1 text-sm text-gray-500">
              {items.length} {items.length === 1 ? "template" : "templates"}
              {tab.kind === "mine" ? " — yours only" : ""}
            </p>
          </div>
          <Button onClick={() => setEditorTarget("new")}>
            <Plus size={16} /> New Template
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative min-w-52 flex-1 sm:max-w-xs">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">
              <Search size={16} />
            </span>
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search templates…"
              aria-label="Search templates"
              className="w-full rounded-xl border border-navy-100 bg-white py-2.5 pl-9 pr-3 text-sm text-navy-900 placeholder:text-gray-400 focus:border-peach-400 focus:outline-none focus:ring-2 focus:ring-peach-100"
            />
          </div>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Template categories">
            <button type="button" className={tabButtonClass(tab.kind === "all")} onClick={() => setTab({ kind: "all" })}>
              All
            </button>
            <button
              type="button"
              className={tabButtonClass(tab.kind === "mine")}
              onClick={() => setTab({ kind: "mine" })}
            >
              My Templates
            </button>
            {CATEGORIES.map((category) => (
              <button
                key={category}
                type="button"
                className={tabButtonClass(tab.kind === "category" && tab.value === category)}
                onClick={() => setTab({ kind: "category", value: category })}
              >
                {CATEGORY_LABELS[category]}
              </button>
            ))}
          </div>
        </div>

        {notice && (
          <p className="rounded-2xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700" role="status">
            {notice}
          </p>
        )}
        {error && (
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
            <span>{error}</span>
            <Button variant="secondary" size="sm" onClick={() => void load()}>Retry</Button>
          </div>
        )}

        {loading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true" aria-label="Loading templates">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="animate-pulse rounded-3xl border border-navy-100 bg-white p-5">
                <div className="h-5 w-28 rounded-full bg-navy-100" />
                <div className="mt-4 h-4 w-3/4 rounded bg-navy-100" />
                <div className="mt-2 h-3 w-full rounded bg-navy-50" />
                <div className="mt-2 h-3 w-5/6 rounded bg-navy-50" />
                <div className="mt-5 h-9 w-full rounded-xl bg-navy-50" />
              </div>
            ))}
          </div>
        ) : items.length === 0 ? (
          <Card className="flex flex-col items-center gap-4 px-6 py-14 text-center">
            <span className="inline-flex h-16 w-16 items-center justify-center rounded-full bg-lavender-100 text-lavender-600">
              <FileText size={28} />
            </span>
            <div>
              <p className="font-display text-lg font-semibold text-navy-900">
                {tab.kind === "mine" ? "No personal templates yet" : "No templates match"}
              </p>
              <p className="mt-1 max-w-sm text-sm text-gray-500">
                {tab.kind === "mine"
                  ? "Create your own reusable starter from any text you write often."
                  : "Try a different search term or category."}
              </p>
            </div>
            {tab.kind === "mine" ? (
              <Button onClick={() => setEditorTarget("new")}>
                <Plus size={16} /> Create your first template
              </Button>
            ) : (
              <Button variant="secondary" onClick={() => { setSearchInput(""); setSearch(""); setTab({ kind: "all" }); }}>
                Clear filters
              </Button>
            )}
          </Card>
        ) : (
          <>
            {featured.length > 0 && (
              <section aria-label="Featured templates">
                <h3 className="flex items-center gap-2 font-display text-lg font-semibold text-navy-900">
                  <Sparkles size={18} className="text-peach-500" /> Featured
                </h3>
                <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{featured.map(templateCard)}</div>
              </section>
            )}

            {recentTemplates.length > 0 && (
              <section aria-label="Recently used templates">
                <h3 className="flex items-center gap-2 font-display text-lg font-semibold text-navy-900">
                  <Clock size={18} className="text-lavender-600" /> Recently used
                </h3>
                <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{recentTemplates.map(templateCard)}</div>
              </section>
            )}

            <section aria-label="All templates">
              {isDefaultView && (
                <h3 className="font-display text-lg font-semibold text-navy-900">
                  All templates
                </h3>
              )}
              <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {items.map(templateCard)}
              </div>
            </section>

            {tab.kind === "all" && personal.length === 0 && (
              <p className="text-sm text-gray-400">
                Tip: save your own reusable formats with{" "}
                <button type="button" className="font-semibold text-peach-600 hover:text-peach-700" onClick={() => setEditorTarget("new")}>
                  New Template
                </button>{" "}
                — they'll appear here under My Templates.
              </p>
            )}
          </>
        )}
      </div>

      {preview && (
        <TemplatePreviewModal
          template={preview}
          busy={busyId === preview.id}
          onClose={() => setPreview(null)}
          onUse={() => void useTemplate(preview)}
          onEdit={
            preview.is_system
              ? undefined
              : () => {
                  setPreview(null);
                  setEditorTarget(preview);
                }
          }
        />
      )}

      {editorTarget && (
        <TemplateEditorModal
          initial={editorTarget === "new" ? null : editorTarget}
          onClose={() => setEditorTarget(null)}
          onSave={savePersonal}
        />
      )}

      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/50 px-4" role="dialog" aria-modal="true" aria-label="Delete template">
          <Card className="w-full max-w-md p-6 shadow-card-hover">
            <h3 className="font-display text-lg font-semibold text-navy-900">Delete this template?</h3>
            <p className="mt-2 text-sm leading-relaxed text-gray-500">
              “{deleteTarget.title}” will be permanently deleted. Documents you already created
              from it are not affected.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setDeleteTarget(null)}>Cancel</Button>
              <Button
                variant="danger"
                disabled={busyId === deleteTarget.id}
                onClick={async () => {
                  setBusyId(deleteTarget.id);
                  try {
                    await templatesApi.remove(deleteTarget.id);
                    setDeleteTarget(null);
                    setNotice("Your template was deleted.");
                    await load();
                  } catch (err) {
                    setError(err instanceof ApiError ? err.message : "We couldn't delete that template.");
                  } finally {
                    setBusyId(null);
                  }
                }}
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

function TemplatePreviewModal({
  template,
  busy,
  onClose,
  onUse,
  onEdit,
}: {
  template: TemplateOut;
  busy: boolean;
  onClose: () => void;
  onUse: () => void;
  onEdit?: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/50 px-4 py-6" role="dialog" aria-modal="true" aria-label={`Preview ${template.title}`}>
      <Card className="flex max-h-full w-full max-w-2xl flex-col shadow-card-hover">
        <div className="flex items-start justify-between gap-3 border-b border-gray-100 px-6 py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className={cn("rounded-full px-2.5 py-1 text-[11px] font-semibold", CATEGORY_BADGES[template.category])}>
                {CATEGORY_LABELS[template.category]}
              </span>
              {template.is_system ? (
                <span className="rounded-full bg-cream px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-gray-500">
                  System template
                </span>
              ) : (
                <span className="rounded-full bg-lavender-100 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-lavender-700">
                  Your template
                </span>
              )}
            </div>
            <h3 className="mt-2 truncate font-display text-xl font-semibold text-navy-900">{template.title}</h3>
            <p className="mt-0.5 text-sm text-gray-500">{template.description}</p>
          </div>
          <button type="button" aria-label="Close preview" onClick={onClose} className="rounded-lg p-2 text-gray-400 transition-colors hover:bg-navy-50 hover:text-navy-900">
            <X size={18} />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">
          <RichTextEditor
            value={template.content ?? EMPTY_DOC}
            onChange={() => undefined}
            editable={false}
            showToolbar={false}
            minHeightClass="min-h-[240px]"
            ariaLabel={`${template.title} content preview`}
          />
        </div>
        <div className="flex flex-wrap items-center gap-2 border-t border-gray-100 px-6 py-4">
          {onEdit && (
            <Button variant="secondary" onClick={onEdit}>
              <PenLine size={15} /> Edit template
            </Button>
          )}
          <Button className="ml-auto" disabled={busy} onClick={onUse}>
            Use Template — creates a new document
          </Button>
        </div>
      </Card>
    </div>
  );
}

function TemplateEditorModal({
  initial,
  onClose,
  onSave,
}: {
  initial: TemplateOut | null;
  onClose: () => void;
  onSave: (payload: {
    title: string;
    description: string;
    category: TemplateCategory;
    content: RichDoc;
  }) => Promise<void>;
}) {
  const [title, setTitle] = useState(initial?.title ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [category, setCategory] = useState<TemplateCategory>(initial?.category ?? "general_communication");
  const [content, setContent] = useState<RichDoc>(initial?.content ?? EMPTY_DOC);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const submit = async () => {
    if (!title.trim()) {
      setFormError("Please give your template a title.");
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      await onSave({ title: title.trim(), description: description.trim(), category, content });
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : "We couldn't save your template. Please try again.");
      setSaving(false);
    }
  };

  const fieldClass =
    "w-full rounded-xl border border-navy-100 px-3.5 py-2.5 text-sm text-navy-900 placeholder:text-gray-400 focus:border-peach-400 focus:outline-none focus:ring-2 focus:ring-peach-100";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/50 px-4 py-6" role="dialog" aria-modal="true" aria-label={initial ? "Edit template" : "Create template"}>
      <Card className="flex max-h-full w-full max-w-2xl flex-col shadow-card-hover">
        <div className="flex items-start justify-between gap-3 border-b border-gray-100 px-6 py-4">
          <div>
            <h3 className="font-display text-xl font-semibold text-navy-900">
              {initial ? "Edit template" : "New template"}
            </h3>
            <p className="mt-0.5 text-sm text-gray-500">Yours alone — save any format you reuse.</p>
          </div>
          <button type="button" aria-label="Close editor" onClick={onClose} className="rounded-lg p-2 text-gray-400 transition-colors hover:bg-navy-50 hover:text-navy-900">
            <X size={18} />
          </button>
        </div>
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-6 py-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="tpl-title" className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-400">
                Title
              </label>
              <input id="tpl-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Weekly client update" className={fieldClass} maxLength={200} />
            </div>
            <div>
              <label htmlFor="tpl-category" className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-400">
                Category
              </label>
              <select id="tpl-category" value={category} onChange={(e) => setCategory(e.target.value as TemplateCategory)} className={fieldClass}>
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>{CATEGORY_LABELS[c]}</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label htmlFor="tpl-description" className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-400">
              Short description
            </label>
            <input id="tpl-description" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="When would you use this template?" className={fieldClass} maxLength={500} />
          </div>
          <div>
            <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-400">
              Template content
            </span>
            <div className="overflow-hidden rounded-2xl border border-navy-100">
              <RichTextEditor
                value={content}
                onChange={setContent}
                placeholder="Write the reusable content… use [brackets] for parts you'll personalise each time."
                minHeightClass="min-h-[220px]"
                ariaLabel="Template content"
              />
            </div>
          </div>
          {formError && (
            <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
              {formError}
            </p>
          )}
        </div>
        <div className="flex justify-end gap-2 border-t border-gray-100 px-6 py-4">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button disabled={saving} onClick={() => void submit()}>
            {saving ? "Saving…" : initial ? "Save changes" : "Create template"}
          </Button>
        </div>
      </Card>
    </div>
  );
}
