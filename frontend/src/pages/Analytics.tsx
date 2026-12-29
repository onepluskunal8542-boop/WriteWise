import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { useAuth } from "@/auth/AuthContext";
import { AppShell } from "@/components/layout/AppShell";
import { isAdminRole } from "@/components/layout/navItems";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import {
  ApiError,
  DOCUMENT_TYPE_LABELS,
  fetchAnalytics,
  fetchOrganizationAnalytics,
  type AnalyticsSummary,
  type DocumentType,
  type OrganizationAnalytics,
} from "@/lib/api";
import { CHART_THEME } from "@/lib/chartTheme";
import { cn } from "@/lib/cn";

/**
 * Analytics (integration pass): every number comes from the signed-in
 * user's persisted documents and personal templates via
 * GET /dashboard/analytics. Recent AI Studio generations are not stored
 * server-side, so they are deliberately not counted or estimated here.
 */
export default function Analytics() {
  const { user } = useAuth();
  const [data, setData] = useState<AnalyticsSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Organisation-wide analytics (Phase 7 completion) — Admins only; the
  // backend enforces this (403), the UI simply doesn't request it otherwise.
  const [orgData, setOrgData] = useState<OrganizationAnalytics | null>(null);
  const [orgLoading, setOrgLoading] = useState(false);
  const [orgError, setOrgError] = useState<string | null>(null);

  const loadOrganization = useCallback(async () => {
    setOrgLoading(true);
    setOrgError(null);
    try {
      setOrgData(await fetchOrganizationAnalytics());
    } catch (err) {
      setOrgError(
        err instanceof ApiError
          ? err.message
          : "We couldn't load organisation analytics.",
      );
    } finally {
      setOrgLoading(false);
    }
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await fetchAnalytics());
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "We couldn't load your analytics. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const isAdmin = user ? isAdminRole(user.role) : false;
  useEffect(() => {
    if (isAdmin) void loadOrganization();
  }, [isAdmin, loadOrganization]);

  if (!user) return null;

  const isEmpty = data !== null && data.total_documents === 0 && data.personal_templates === 0;

  const typeChartData = (data?.documents_by_type ?? []).map((row) => ({
    label:
      DOCUMENT_TYPE_LABELS[row.document_type as DocumentType] ?? row.document_type,
    count: row.count,
  }));

  const activityChartData = (data?.activity_last_14_days ?? []).map((day) => ({
    label: new Date(`${day.date}T00:00:00Z`).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    }),
    updated: day.documents_updated,
  }));

  const statCards = data
    ? [
        {
          label: "Total documents",
          value: String(data.total_documents),
        },
        {
          label: "Words written",
          value: data.total_words.toLocaleString("en-IN"),
        },
        {
          label: "Avg words / document",
          value: Math.round(data.average_words_per_document).toLocaleString("en-IN"),
        },
        {
          label: "Archived",
          value: String(data.archived_documents),
        },
        {
          label: "Personal templates",
          value: String(data.personal_templates),
        },
      ]
    : [];

  return (
    <AppShell>
      <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
        <div>
          <h1 className="font-display text-2xl font-semibold text-ink-900">Analytics</h1>
          <p className="mt-1 text-sm text-ink-400">
            Your writing activity, from your saved documents
          </p>
        </div>

        {loading ? (
          <Card className="h-32 animate-pulse" role="status" aria-label="Loading analytics" />
        ) : error ? (
          <Card className="flex flex-wrap items-center gap-3 p-6">
            <p className="text-sm text-red-700" role="alert">
              {error}
            </p>
            <Button variant="secondary" size="sm" onClick={() => void load()}>
              Retry
            </Button>
          </Card>
        ) : data ? (
          <>
            <Card className="grid grid-cols-2 lg:grid-cols-5">
              {statCards.map((card, index) => (
                <div
                  key={card.label}
                  className={cn(
                    "border-stone-100 p-5 sm:p-6",
                    index === 0 && "border-b border-r lg:border-b-0",
                    index === 1 && "border-b lg:border-b-0 lg:border-r",
                    index === 2 && "border-b border-r lg:border-b-0",
                    index === 3 && "border-b lg:border-b-0 lg:border-r",
                    index === 4 && "col-span-2 lg:col-span-1",
                  )}
                >
                  <p className="font-display text-3xl font-semibold tabular-nums text-ink-900">
                    {card.value}
                  </p>
                  <p className="mt-1 text-sm text-ink-400">{card.label}</p>
                </div>
              ))}
            </Card>

            {isEmpty ? (
              <Card className="p-8 text-center">
                <h3 className="font-display text-lg font-semibold text-ink-900">
                  No document data yet
                </h3>
                <p className="mx-auto mt-2 max-w-md text-sm text-ink-400">
                  Your analytics are calculated from your saved documents and personal
                  templates. Create your first document and these charts will come to life
                  with real numbers.
                </p>
                <div className="mt-5 flex flex-wrap justify-center gap-3">
                  <Link to="/app/documents">
                    <Button>Go to My Documents</Button>
                  </Link>
                  <Link to="/app/templates">
                    <Button variant="secondary">Browse templates</Button>
                  </Link>
                </div>
              </Card>
            ) : (
              <div className="grid gap-6 lg:grid-cols-2">
                <Card className="p-5">
                  <h3 className="font-display text-lg font-semibold text-ink-900">
                    Documents updated — last 14 days
                  </h3>
                  <p className="mt-1 text-xs text-ink-400">
                    Counted by each document&apos;s last-saved date.
                  </p>
                  <div className="mt-4 h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={activityChartData} margin={{ top: 8, right: 8, bottom: 0, left: -18 }}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={CHART_THEME.colors.grid} />
                        <XAxis dataKey="label" tick={CHART_THEME.axisTick} axisLine={false} tickLine={false} interval="preserveStartEnd" />
                        <YAxis allowDecimals={false} tick={CHART_THEME.axisTick} axisLine={false} tickLine={false} />
                        <Tooltip
                          cursor={{ fill: CHART_THEME.colors.cursor }}
                          contentStyle={CHART_THEME.tooltipStyle}
                        />
                        <Bar dataKey="updated" name="Documents updated" fill={CHART_THEME.colors.sage} radius={CHART_THEME.barRadius} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </Card>

                <Card className="p-5">
                  <h3 className="font-display text-lg font-semibold text-ink-900">
                    Documents by type
                  </h3>
                  <p className="mt-1 text-xs text-ink-400">
                    Across everything you have saved, including archived documents.
                  </p>
                  <div className="mt-4 h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={typeChartData} margin={{ top: 8, right: 8, bottom: 0, left: -18 }}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={CHART_THEME.colors.grid} />
                        <XAxis dataKey="label" tick={CHART_THEME.axisTick} axisLine={false} tickLine={false} interval={0} />
                        <YAxis allowDecimals={false} tick={CHART_THEME.axisTick} axisLine={false} tickLine={false} />
                        <Tooltip
                          cursor={{ fill: CHART_THEME.colors.cursor }}
                          contentStyle={CHART_THEME.tooltipStyle}
                        />
                        <Bar dataKey="count" name="Documents" fill={CHART_THEME.colors.forest} radius={CHART_THEME.barRadius} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </Card>
              </div>
            )}

            {isAdmin && (
              <Card className="p-5">
                <h3 className="font-display text-lg font-semibold text-ink-900">
                  Organisation-wide
                </h3>
                <p className="mt-1 text-xs text-ink-400">
                  All members of your organisation — visible to admins only, computed
                  from everyone&apos;s saved documents.
                </p>
                {orgLoading ? (
                  <p className="mt-4 text-sm text-ink-400" role="status">
                    Loading organisation analytics…
                  </p>
                ) : orgError ? (
                  <div className="mt-4 flex flex-wrap items-center gap-3">
                    <p className="text-sm text-red-700" role="alert">
                      {orgError}
                    </p>
                    <Button variant="secondary" size="sm" onClick={() => void loadOrganization()}>
                      Retry
                    </Button>
                  </div>
                ) : orgData ? (
                  <>
                    <div className="mt-4 flex flex-wrap gap-x-8 gap-y-2 text-sm tabular-nums text-ink-800">
                      <span>
                        <strong className="font-semibold">{orgData.total_documents}</strong>{" "}
                        documents
                      </span>
                      <span>
                        <strong className="font-semibold">
                          {orgData.total_words.toLocaleString("en-IN")}
                        </strong>{" "}
                        words
                      </span>
                      <span>
                        <strong className="font-semibold">{orgData.active_users}</strong> of{" "}
                        {orgData.total_users} members active
                      </span>
                      <span>
                        <strong className="font-semibold">{orgData.archived_documents}</strong>{" "}
                        archived
                      </span>
                    </div>
                    <div className="mt-4 overflow-x-auto">
                      <table className="w-full min-w-[560px] text-left text-sm">
                        <thead>
                          <tr className="border-b border-stone-100 text-xs uppercase tracking-wide text-ink-400">
                            <th className="py-2 pr-4 font-semibold">Member</th>
                            <th className="py-2 pr-4 font-semibold">Documents</th>
                            <th className="py-2 pr-4 font-semibold">Words</th>
                            <th className="py-2 font-semibold">Archived</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-stone-100">
                          {orgData.members.map((member) => (
                            <tr key={member.user_id} className="text-ink-800">
                              <td className="py-2.5 pr-4">
                                <span className="font-medium text-ink-900">
                                  {member.full_name}
                                </span>{" "}
                                <span className="text-ink-300">{member.email}</span>
                              </td>
                              <td className="py-2.5 pr-4 tabular-nums">{member.documents}</td>
                              <td className="py-2.5 pr-4 tabular-nums">
                                {member.words.toLocaleString("en-IN")}
                              </td>
                              <td className="py-2.5 tabular-nums">
                                {member.archived_documents}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </>
                ) : null}
              </Card>
            )}

            <p className="text-xs leading-relaxed text-ink-300">
              Based only on your saved documents and personal templates. AI Studio
              generations aren&apos;t stored, so they aren&apos;t counted here.
            </p>
          </>
        ) : null}
      </div>
    </AppShell>
  );
}
