import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import { AppShell } from "@/components/layout/AppShell";
import { getAppNavItems, isAdminRole, practicalRoleLabel } from "@/components/layout/navItems";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import {
  Archive,
  ArrowRight,
  Clock,
  FileText,
  Layers,
  PenLine,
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

const TYPE_PILL_STYLES: Record<string, string> = {
  general: "bg-gray-100 text-gray-600",
  email: "bg-lavender-100 text-lavender-700",
  report: "bg-navy-100 text-navy-700",
  essay: "bg-peach-100 text-peach-600",
  proposal: "bg-green-50 text-green-700",
  resume: "bg-cream text-gray-600",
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

function greetingForHour(hour: number): string {
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

const MOTIVATIONAL = [
  "Great writing starts with a clear first sentence.",
  "Small edits, big impact — polish one paragraph today.",
  "Your best draft is one honest revision away.",
  "Write the rough version first; refinement comes next.",
];

export default function Dashboard() {
  const { user, logout } = useAuth();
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
  const isAdmin = isAdminRole(user.role);
  const today = new Date().toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  const message =
    MOTIVATIONAL[new Date().getDate() % MOTIVATIONAL.length] ??
    MOTIVATIONAL[0];

  const navItems = getAppNavItems(isAdmin);

  const statCards = summary
    ? [
        {
          label: "Total documents",
          value: String(summary.stats.total_documents),
          icon: <FileText size={20} />,
          iconClass: "bg-lavender-100 text-lavender-700",
        },
        {
          label: "Words written",
          value: summary.stats.total_words.toLocaleString("en-IN"),
          icon: <PenLine size={20} />,
          iconClass: "bg-peach-100 text-peach-600",
        },
        {
          label: "Archived documents",
          value: String(summary.stats.archived_documents),
          icon: <Archive size={20} />,
          iconClass: "bg-navy-100 text-navy-700",
        },
        {
          label: "Personal templates",
          value: String(summary.stats.personal_templates),
          icon: <Layers size={20} />,
          iconClass: "bg-green-50 text-green-700",
        },
      ]
    : [];

  return (
    <AppShell
      title="Dashboard"
      subtitle="Your WriteWise workspace at a glance"
      navItems={navItems}
      userName={user.full_name}
      userRoleLabel={practicalRoleLabel(user.role)}
      workspaceName="WriteWise Workspace"
      onLogout={() => void logout()}
    >
      <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
        {/* Welcome band */}
        <section className="relative overflow-hidden rounded-3xl bg-navy-900 p-6 text-white shadow-card sm:p-8">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-peach-500/20 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-20 left-1/3 h-48 w-48 rounded-full bg-lavender-300/20 blur-3xl"
          />
          <p className="relative text-sm font-medium text-lavender-200">{today}</p>
          <h2 className="relative mt-2 font-display text-2xl font-semibold sm:text-3xl">
            {greetingForHour(new Date().getHours())}, {firstName}
          </h2>
          <p className="relative mt-2 max-w-xl text-sm text-navy-100">{message}</p>
          <div className="relative mt-6">
            <Button variant="primary" onClick={() => navigate("/app/write")}>
              Start Writing <ArrowRight size={16} />
            </Button>
          </div>
        </section>

        {loading && (
          <p className="py-10 text-center text-sm text-gray-500">Loading your dashboard…</p>
        )}

        {error && !loading && (
          <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
            {error}
          </div>
        )}

        {summary && (
          <>
            {/* Statistics */}
            <section aria-label="Workspace statistics">
              <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                {statCards.map((card) => (
                  <Card key={card.label} className="p-5">
                    <div
                      className={cn(
                        "mb-4 inline-flex h-11 w-11 items-center justify-center rounded-xl",
                        card.iconClass,
                      )}
                    >
                      {card.icon}
                    </div>
                    <p className="font-display text-2xl font-semibold text-navy-900">
                      {card.value}
                    </p>
                    <p className="mt-1 text-sm text-gray-500">{card.label}</p>
                  </Card>
                ))}
              </div>
            </section>

            <div className="grid gap-6 lg:grid-cols-3">
              {/* Recent documents (genuine, from saved documents) */}
              <Card className="lg:col-span-2">
                <div className="flex items-center justify-between px-5 pb-3 pt-5">
                  <h3 className="font-display text-lg font-semibold text-navy-900">
                    Recent documents
                  </h3>
                  <Link
                    to="/app/documents"
                    className="text-sm font-semibold text-peach-600 underline-offset-2 hover:text-peach-700 hover:underline"
                  >
                    View all
                  </Link>
                </div>
                {summary.recent_documents.length === 0 ? (
                  <p className="px-5 pb-6 text-sm text-gray-500">
                    No documents yet — create your first one from Quick actions, and it will
                    appear here.
                  </p>
                ) : (
                  <ul className="divide-y divide-gray-100">
                    {summary.recent_documents.map((item) => (
                      <li key={item.id}>
                        <Link
                          to={`/app/documents/${item.id}`}
                          className="flex items-center gap-3 px-5 py-3.5 transition-colors hover:bg-cream-50"
                        >
                          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-navy-50 text-navy-700">
                            <FileText size={18} />
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium text-navy-900">
                              {item.title}
                            </p>
                            <p className="flex items-center gap-1 text-xs text-gray-500">
                              <Clock size={12} /> {formatRelative(item.updated_at)}
                            </p>
                          </div>
                          <span
                            className={cn(
                              "shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold",
                              item.is_archived
                                ? "bg-gray-100 text-gray-500"
                                : TYPE_PILL_STYLES[item.document_type] ??
                                    "bg-gray-100 text-gray-600",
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
                <h3 className="font-display text-lg font-semibold text-navy-900">
                  Quick actions
                </h3>
                <div className="mt-4 space-y-2.5">
                  <Link
                    to="/app/write"
                    className="flex items-center gap-3 rounded-2xl border border-peach-300 bg-peach-50 px-4 py-3 text-sm font-medium text-navy-900 transition-colors hover:border-peach-400 hover:bg-peach-100"
                  >
                    <Sparkles size={18} className="text-peach-500" />
                    Open AI Studio
                    <ArrowRight size={16} className="ml-auto text-peach-600" />
                  </Link>
                  <button
                    type="button"
                    onClick={() => void createDocument()}
                    disabled={creating}
                    className="flex w-full items-center gap-3 rounded-2xl border border-navy-100 px-4 py-3 text-left text-sm font-medium text-navy-900 transition-colors hover:border-peach-300 hover:bg-peach-50 disabled:opacity-60"
                  >
                    <FileText size={18} className="text-navy-700" />
                    {creating ? "Creating…" : "New document"}
                    <ArrowRight size={16} className="ml-auto text-gray-400" />
                  </button>
                  <Link
                    to="/app/documents"
                    className="flex items-center gap-3 rounded-2xl border border-navy-100 px-4 py-3 text-sm font-medium text-navy-900 transition-colors hover:border-peach-300 hover:bg-peach-50"
                  >
                    <FileText size={18} className="text-navy-700" />
                    View documents
                    <ArrowRight size={16} className="ml-auto text-gray-400" />
                  </Link>
                  <Link
                    to="/app/templates"
                    className="flex items-center gap-3 rounded-2xl border border-navy-100 px-4 py-3 text-sm font-medium text-navy-900 transition-colors hover:border-peach-300 hover:bg-peach-50"
                  >
                    <Layers size={18} className="text-lavender-600" />
                    Explore templates
                    <ArrowRight size={16} className="ml-auto text-gray-400" />
                  </Link>
                  <Link
                    to="/settings"
                    className="flex items-center gap-3 rounded-2xl border border-navy-100 px-4 py-3 text-sm font-medium text-navy-900 transition-colors hover:border-peach-300 hover:bg-peach-50"
                  >
                    View settings
                    <ArrowRight size={16} className="ml-auto text-gray-400" />
                  </Link>
                </div>
                <p className="mt-4 text-xs leading-relaxed text-gray-500">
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
