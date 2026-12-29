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
import {
  getAppNavItems,
  isAdminRole,
  practicalRoleLabel,
} from "@/components/layout/navItems";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Archive, FileText, Layers, PenLine } from "@/components/ui/icons";
import {
  ApiError,
  DOCUMENT_TYPE_LABELS,
  fetchAnalytics,
  fetchOrganizationAnalytics,
  type AnalyticsSummary,
  type DocumentType,
  type OrganizationAnalytics,
} from "@/lib/api";

/**
 * Analytics (integration pass): every number comes from the signed-in
 * user's persisted documents and personal templates via
 * GET /dashboard/analytics. Recent AI Studio generations are not stored
 * server-side, so they are deliberately not counted or estimated here.
 */
export default function Analytics() {
  const { user, logout } = useAuth();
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
          icon: <FileText size={20} />,
          iconClass: "bg-lavender-100 text-lavender-700",
        },
        {
          label: "Words written",
          value: data.total_words.toLocaleString("en-IN"),
          icon: <PenLine size={20} />,
          iconClass: "bg-peach-100 text-peach-600",
        },
        {
          label: "Avg words / document",
          value: Math.round(data.average_words_per_document).toLocaleString("en-IN"),
          icon: <Layers size={20} />,
          iconClass: "bg-navy-100 text-navy-700",
        },
        {
          label: "Archived",
          value: String(data.archived_documents),
          icon: <Archive size={20} />,
          iconClass: "bg-gray-100 text-gray-600",
        },
        {
          label: "Personal templates",
          value: String(data.personal_templates),
          icon: <Layers size={20} />,
          iconClass: "bg-green-50 text-green-700",
        },
      ]
    : [];

  return (
    <AppShell
      title="Analytics"
      subtitle="Your writing activity, from your saved documents"
      navItems={getAppNavItems(isAdmin)}
      userName={user.full_name}
      userRoleLabel={practicalRoleLabel(user.role)}
      workspaceName="WriteWise Workspace"
      onLogout={() => void logout()}
    >
      <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
        {loading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5" role="status" aria-label="Loading analytics">
            {[0, 1, 2, 3, 4].map((i) => (
              <Card key={i} className="animate-pulse p-5">
                <div className="h-10 w-10 rounded-xl bg-navy-50" />
                <div className="mt-4 h-7 w-16 rounded bg-navy-50" />
                <div className="mt-2 h-4 w-24 rounded bg-navy-50" />
              </Card>
            ))}
          </div>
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
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              {statCards.map((card) => (
                <Card key={card.label} className="p-5">
                  <span
                    className={`inline-flex h-10 w-10 items-center justify-center rounded-xl ${card.iconClass}`}
                  >
                    {card.icon}
                  </span>
                  <p className="mt-3 font-display text-2xl font-semibold text-navy-900">
                    {card.value}
                  </p>
                  <p className="mt-1 text-sm text-gray-500">{card.label}</p>
                </Card>
              ))}
            </div>

            {isEmpty ? (
              <Card className="p-8 text-center">
                <h3 className="font-display text-lg font-semibold text-navy-900">
                  No document data yet
                </h3>
                <p className="mx-auto mt-2 max-w-md text-sm text-gray-500">
                  Your analytics are calculated from your saved documents and personal
                  templates. Create your first document and these charts will come to life
                  with real numbers.
                </p>
                <div className="mt-5 flex flex-wrap justify-center gap-3">
                  <Link
                    to="/app/documents"
                    className="inline-flex items-center rounded-full bg-peach-500 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-peach-600"
                  >
                    Go to My Documents
                  </Link>
                  <Link
                    to="/app/templates"
                    className="inline-flex items-center rounded-full border border-navy-200 px-5 py-2.5 text-sm font-semibold text-navy-800 transition-colors hover:border-peach-300 hover:bg-peach-50"
                  >
                    Browse templates
                  </Link>
                </div>
              </Card>
            ) : (
              <div className="grid gap-6 lg:grid-cols-2">
                <Card className="p-5">
                  <h3 className="font-display text-lg font-semibold text-navy-900">
                    Documents updated — last 14 days
                  </h3>
                  <p className="mt-1 text-xs text-gray-500">
                    Counted by each document&apos;s last-saved date.
                  </p>
                  <div className="mt-4 h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={activityChartData} margin={{ top: 8, right: 8, bottom: 0, left: -18 }}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E9E5F6" />
                        <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#6B7280" }} axisLine={false} tickLine={false} interval="preserveStartEnd" />
                        <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#6B7280" }} axisLine={false} tickLine={false} />
                        <Tooltip
                          cursor={{ fill: "#F8F5F0" }}
                          contentStyle={{ borderRadius: 12, border: "1px solid #E9E5F6", fontSize: 12 }}
                        />
                        <Bar dataKey="updated" name="Documents updated" fill="#F58E68" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </Card>

                <Card className="p-5">
                  <h3 className="font-display text-lg font-semibold text-navy-900">
                    Documents by type
                  </h3>
                  <p className="mt-1 text-xs text-gray-500">
                    Across everything you have saved, including archived documents.
                  </p>
                  <div className="mt-4 h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={typeChartData} margin={{ top: 8, right: 8, bottom: 0, left: -18 }}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E9E5F6" />
                        <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#6B7280" }} axisLine={false} tickLine={false} interval={0} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#6B7280" }} axisLine={false} tickLine={false} />
                        <Tooltip
                          cursor={{ fill: "#F8F5F0" }}
                          contentStyle={{ borderRadius: 12, border: "1px solid #E9E5F6", fontSize: 12 }}
                        />
                        <Bar dataKey="count" name="Documents" fill="#17243B" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </Card>
              </div>
            )}

            {isAdmin && (
              <Card className="p-5">
                <h3 className="font-display text-lg font-semibold text-navy-900">
                  Organisation-wide
                </h3>
                <p className="mt-1 text-xs text-gray-500">
                  All members of your organisation — visible to admins only, computed
                  from everyone&apos;s saved documents.
                </p>
                {orgLoading ? (
                  <p className="mt-4 text-sm text-gray-500" role="status">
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
                    <div className="mt-4 flex flex-wrap gap-x-8 gap-y-2 text-sm text-navy-800">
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
                          <tr className="border-b border-gray-100 text-xs uppercase tracking-wide text-gray-400">
                            <th className="py-2 pr-4 font-semibold">Member</th>
                            <th className="py-2 pr-4 font-semibold">Documents</th>
                            <th className="py-2 pr-4 font-semibold">Words</th>
                            <th className="py-2 font-semibold">Archived</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-50">
                          {orgData.members.map((member) => (
                            <tr key={member.user_id} className="text-navy-800">
                              <td className="py-2.5 pr-4">
                                <span className="font-medium text-navy-900">
                                  {member.full_name}
                                </span>{" "}
                                <span className="text-gray-400">{member.email}</span>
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

            <p className="text-xs leading-relaxed text-gray-400">
              Based only on your saved documents and personal templates. AI Studio
              generations aren&apos;t stored, so they aren&apos;t counted here.
            </p>
          </>
        ) : null}
      </div>
    </AppShell>
  );
}
