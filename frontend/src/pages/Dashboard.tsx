import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import { AppShell } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import {
  Archive,
  ArrowRight,
  Clock,
  FileText,
  Layers,
  PenLine,
  Settings,
  Sparkles,
} from "@/components/ui/icons";
import { useAuth } from "@/auth/AuthContext";
import {
  DOCUMENT_TYPE_LABELS,
  documentsApi,
  fetchDashboardSummary,
  organizationApi,
  type DashboardSummary,
  type DocumentType,
} from "@/lib/api";
import { cn } from "@/lib/cn";

// One neutral editorial badge treatment for every document type
// (archived gets the quieter stone variant below) — no rainbow pills.
const TYPE_BADGE_CLASS = "bg-forest-50 text-forest-700";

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

function greetingForHour(hour: number): string {
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export default function Dashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);

  const createDocument = async () => {
    setCreating(true);
    try {
      // Organisation default document type (Phase 6 preference); falls back
      // to "general" for users without an organisation or on any failure.
      let documentType: DocumentType = "general";
      try {
        documentType = (await organizationApi.getMy()).default_document_type;
      } catch {
        /* no organisation / offline — keep the general default */
      }
      const created = await documentsApi.create({ document_type: documentType });
      navigate(`/app/documents/${created.id}`);
    } catch {
      setCreating(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const data = await fetchDashboardSummary();
        if (!cancelled) setSummary(data);
      } catch {
        if (!cancelled)
          setError("We couldn't load your dashboard summary. Please try again in a moment.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (!user) return null;

  const firstName = user.full_name.trim().split(/\s+/)[0] ?? user.full_name;
  const today = new Date().toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  const statCards = summary
    ? [
        {
          label: "Total documents",
          value: String(summary.stats.total_documents),
          icon: <FileText size={20} />,
          iconClass: "bg-forest-50 text-forest-600",
        },
        {
          label: "Words written",
          value: summary.stats.total_words.toLocaleString("en-IN"),
          icon: <PenLine size={20} />,
          iconClass: "bg-forest-50 text-forest-600",
        },
        {
          label: "Archived documents",
          value: String(summary.stats.archived_documents),
          icon: <Archive size={20} />,
          iconClass: "bg-forest-50 text-forest-600",
        },
        {
          label: "Personal templates",
          value: String(summary.stats.personal_templates),
          icon: <Layers size={20} />,
          iconClass: "bg-forest-50 text-forest-600",
        },
      ]
    : [];

  return (
    <AppShell>
      <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
        {/* Welcome band */}
        <section className="flex flex-wrap items-end justify-between gap-5 rounded-2xl bg-forest-700 p-6 text-white shadow-card sm:p-8">
          <div>
            <p className="text-sm font-medium text-sage">{today}</p>
            <h1 className="mt-2 font-display text-3xl font-semibold leading-tight sm:text-4xl">
              {greetingForHour(new Date().getHours())}, {firstName}
            </h1>
          </div>
          <Button
            variant="primary"
            className="bg-white text-forest-800 hover:bg-sage hover:text-forest-900"
            onClick={() => navigate("/app/write")}
          >
            Start Writing <ArrowRight size={16} />
          </Button>
        </section>

        {loading && (
          <div className="space-y-4" role="status" aria-label="Loading your dashboard">
            <div className="h-32 animate-pulse rounded-xl bg-stone-100" />
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="h-28 animate-pulse rounded-xl bg-stone-100" />
              ))}
            </div>
          </div>
        )}

        {error && !loading && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
            {error}
          </div>
        )}

        {summary && (
          <>
            {/* Statistics */}
            <section aria-label="Workspace statistics">
              <Card className="grid grid-cols-2 lg:grid-cols-4">
                {statCards.map((card, index) => (
                  <div
                    key={card.label}
                    className={cn(
                      "p-5 sm:p-6",
                      index < 2 && "border-b border-stone-100 lg:border-b-0",
                      index % 2 === 0 && "border-r border-stone-100",
                      index < 3 && "lg:border-r",
                      index === 3 && "lg:border-r-0",
                    )}
                  >
                    <div
                      className={cn(
                        "mb-4 inline-flex h-9 w-9 items-center justify-center rounded-lg",
                        card.iconClass,
                      )}
                    >
                      {card.icon}
                    </div>
                    <p className="font-display text-3xl font-semibold tabular-nums text-ink-900">
                      {card.value}
                    </p>
                    <p className="mt-1 text-sm text-ink-500">{card.label}</p>
                  </div>
                ))}
              </Card>
            </section>

            <div className="grid gap-6 lg:grid-cols-3">
              {/* Recent documents (genuine, from saved documents) */}
              <Card className="lg:col-span-2">
                <div className="flex items-center justify-between px-5 pb-3 pt-5">
                  <h3 className="font-display text-lg font-semibold text-ink-900">
                    Recent documents
                  </h3>
                  <Link
                    to="/app/documents"
                    className="text-sm font-semibold text-forest-600 underline-offset-2 hover:text-forest-700 hover:underline"
                  >
                    View all
                  </Link>
                </div>
                {summary.recent_documents.length === 0 ? (
                  <p className="px-5 pb-6 text-sm text-ink-400">
                    No documents yet — create your first one from Quick actions, and it will
                    appear here.
                  </p>
                ) : (
                  <ul className="divide-y divide-stone-100">
                    {summary.recent_documents.map((item) => (
                      <li key={item.id}>
                        <Link
                          to={`/app/documents/${item.id}`}
                          className="flex items-center gap-3 px-5 py-3.5 transition-colors hover:bg-paper"
                        >
                          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-forest-50 text-forest-700">
                            <FileText size={18} />
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium text-ink-900">
                              {item.title}
                            </p>
                            <p className="flex items-center gap-1 text-xs text-ink-400">
                              <Clock size={12} /> {formatRelative(item.updated_at)}
                            </p>
                          </div>
                          <span
                            className={cn(
                              "shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold",
                              item.is_archived
                                ? "bg-paper-100 text-ink-400"
                                : TYPE_BADGE_CLASS,
                            )}
                          >
                            {item.is_archived
                              ? "Archived"
                              : (DOCUMENT_TYPE_LABELS[item.document_type as DocumentType] ??
                                item.document_type)}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>

              {/* Quick actions */}
              <Card className="p-5" id="quick-actions">
                <h3 className="font-display text-lg font-semibold text-ink-900">
                  Quick actions
                </h3>
                <div className="mt-4 space-y-2.5">
                  <Link
                    to="/app/write"
                    className="flex items-center gap-3 rounded-xl border border-forest-200 bg-forest-50 px-4 py-3 text-sm font-medium text-ink-900 transition-colors hover:border-forest-300 hover:bg-forest-100"
                  >
                    <Sparkles size={18} className="text-forest-600" />
                    Open AI Studio
                    <ArrowRight size={16} className="ml-auto text-forest-600" />
                  </Link>
                  <button
                    type="button"
                    onClick={() => void createDocument()}
                    disabled={creating}
                    className="flex w-full items-center gap-3 rounded-xl border border-stone-200 bg-white px-4 py-3 text-left text-sm font-medium text-ink-900 transition-colors hover:border-forest-300 hover:bg-forest-50 disabled:opacity-60"
                  >
                    <FileText size={18} className="text-forest-600" />
                    {creating ? "Creating…" : "New document"}
                    <ArrowRight size={16} className="ml-auto text-ink-300" />
                  </button>
                  <Link
                    to="/app/documents"
                    className="flex items-center gap-3 rounded-xl border border-stone-200 bg-white px-4 py-3 text-sm font-medium text-ink-900 transition-colors hover:border-forest-300 hover:bg-forest-50"
                  >
                    <FileText size={18} className="text-forest-600" />
                    View documents
                    <ArrowRight size={16} className="ml-auto text-ink-300" />
                  </Link>
                  <Link
                    to="/app/templates"
                    className="flex items-center gap-3 rounded-xl border border-stone-200 bg-white px-4 py-3 text-sm font-medium text-ink-900 transition-colors hover:border-forest-300 hover:bg-forest-50"
                  >
                    <Layers size={18} className="text-forest-600" />
                    Explore templates
                    <ArrowRight size={16} className="ml-auto text-ink-300" />
                  </Link>
                  <Link
                    to="/settings"
                    className="flex items-center gap-3 rounded-xl border border-stone-200 bg-white px-4 py-3 text-sm font-medium text-ink-900 transition-colors hover:border-forest-300 hover:bg-forest-50"
                  >
                    <Settings size={18} className="text-forest-600" />
                    View settings
                    <ArrowRight size={16} className="ml-auto text-ink-300" />
                  </Link>
                </div>
                <p className="mt-4 text-xs leading-relaxed text-ink-400">
                  Documents, templates, analytics and the AI Writing Studio are live.
                </p>
              </Card>
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}
