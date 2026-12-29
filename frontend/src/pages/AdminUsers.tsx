import { useCallback, useEffect, useState } from "react";

import { useAuth } from "@/auth/AuthContext";
import { AppShell } from "@/components/layout/AppShell";
import { getAppNavItems, practicalRoleLabel } from "@/components/layout/navItems";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Search } from "@/components/ui/icons";
import {
  adminApi,
  ApiError,
  type AdminUser,
} from "@/lib/api";
import { cn } from "@/lib/cn";

function formatDate(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function roleBadgeClass(practical: string): string {
  return practical === "admin"
    ? "bg-peach-100 text-peach-600"
    : "bg-lavender-100 text-lavender-700";
}

export default function AdminUsers() {
  const { user, logout } = useAuth();
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async (query: string) => {
    setLoading(true);
    setError(null);
    try {
      const data = await adminApi.listUsers(query.trim() || undefined);
      setUsers(data);
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) {
        setError("You don't have permission to manage users. This page is for Admins only.");
      } else {
        setError("We couldn't load users. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load("");
  }, [load]);

  // Debounced search against the real backend filter.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load(search);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [search, load]);

  if (!user) return null;

  const act = async (target: AdminUser, run: () => Promise<AdminUser>, message: string) => {
    setBusyId(target.id);
    setNotice(null);
    setError(null);
    try {
      const updated = await run();
      setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
      setNotice(message);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError("Something went wrong. Please try again.");
      }
    } finally {
      setBusyId(null);
    }
  };

  return (
    <AppShell
      title="User management"
      subtitle="Admins can review accounts and adjust access"
      navItems={getAppNavItems(true)}
      userName={user.full_name}
      userRoleLabel={practicalRoleLabel(user.role)}
      workspaceName="WriteWise Workspace"
      onLogout={() => void logout()}
    >
      <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-xl font-semibold text-navy-900">Users</h2>
            <p className="text-sm text-gray-500">
              {users.length} {users.length === 1 ? "user" : "users"} in the workspace
            </p>
          </div>
          <div className="relative w-full sm:w-72">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">
              <Search size={16} />
            </span>
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name or email…"
              aria-label="Search users by name or email"
              className="w-full rounded-xl border border-gray-200 bg-white py-2.5 pl-9 pr-3 text-sm text-navy-900 placeholder:text-gray-400 focus:border-peach-400 focus:outline-none focus:ring-2 focus:ring-peach-100"
            />
          </div>
        </div>

        {error && (
          <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
            {error}
          </p>
        )}
        {notice && (
          <p className="rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700" role="status">
            {notice}
          </p>
        )}

        <Card>
          {loading ? (
            <p className="px-5 py-10 text-center text-sm text-gray-500">Loading users…</p>
          ) : users.length === 0 ? (
            <p className="px-5 py-10 text-center text-sm text-gray-500">
              No users match your search.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-gray-100 text-xs uppercase tracking-wide text-gray-400">
                    <th className="px-5 py-3 font-semibold">User</th>
                    <th className="px-5 py-3 font-semibold">Role</th>
                    <th className="hidden px-5 py-3 font-semibold md:table-cell">Access</th>
                    <th className="hidden px-5 py-3 font-semibold sm:table-cell">Joined</th>
                    <th className="px-5 py-3 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {users.map((target) => {
                    const isSelf = target.id === user.id;
                    const isSuperAdmin = target.role === "super_admin";
                    const busy = busyId === target.id;
                    return (
                      <tr key={target.id} className="hover:bg-cream-50">
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-3">
                            <Avatar name={target.full_name} size="sm" />
                            <div className="min-w-0">
                              <p className="truncate font-medium text-navy-900">
                                {target.full_name}
                                {isSelf && (
                                  <span className="ml-2 rounded-full bg-cream px-2 py-0.5 text-[11px] font-semibold text-gray-500">
                                    You
                                  </span>
                                )}
                              </p>
                              <p className="truncate text-xs text-gray-500">{target.email}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-5 py-3.5">
                          <span
                            className={cn(
                              "rounded-full px-2.5 py-1 text-xs font-semibold",
                              roleBadgeClass(target.practical_role),
                            )}
                          >
                            {target.practical_role === "admin" ? "Admin" : "Employee"}
                          </span>
                          <span className="ml-2 hidden text-xs text-gray-400 lg:inline">
                            {practicalRoleLabel(target.role)}
                          </span>
                        </td>
                        <td className="hidden px-5 py-3.5 md:table-cell">
                          <span className="inline-flex items-center gap-1.5">
                            <span
                              className={cn(
                                "h-2 w-2 rounded-full",
                                target.is_active ? "bg-green-500" : "bg-gray-300",
                              )}
                            />
                            <span className="text-navy-900">
                              {target.is_active ? "Active" : "Inactive"}
                            </span>
                          </span>
                        </td>
                        <td className="hidden px-5 py-3.5 text-gray-500 sm:table-cell">
                          {formatDate(target.created_at)}
                        </td>
                        <td className="px-5 py-3.5">
                          <div className="flex items-center justify-end gap-2">
                            {isSuperAdmin ? (
                              <span className="text-xs text-gray-400">Protected</span>
                            ) : (
                              <>
                                <Button
                                  variant="secondary"
                                  className="px-3 py-1.5 text-xs"
                                  disabled={busy || isSelf}
                                  title={
                                    isSelf
                                      ? "You can't change your own role"
                                      : target.is_admin
                                        ? "Set as Employee"
                                        : "Set as Admin"
                                  }
                                  onClick={() =>
                                    void act(
                                      target,
                                      () =>
                                        adminApi.updateRole(
                                          target.id,
                                          target.is_admin ? "employee" : "admin",
                                        ),
                                      target.is_admin
                                        ? `${target.full_name} is now an Employee.`
                                        : `${target.full_name} is now an Admin.`,
                                    )
                                  }
                                >
                                  {busy ? "…" : target.is_admin ? "Make employee" : "Make admin"}
                                </Button>
                                <Button
                                  variant="secondary"
                                  className="px-3 py-1.5 text-xs"
                                  disabled={busy || (isSelf && target.is_active)}
                                  title={
                                    isSelf && target.is_active
                                      ? "You can't deactivate your own account"
                                      : target.is_active
                                        ? "Deactivate (blocks sign-in)"
                                        : "Reactivate"
                                  }
                                  onClick={() =>
                                    void act(
                                      target,
                                      () =>
                                        adminApi.setStatus(target.id, !target.is_active),
                                      target.is_active
                                        ? `${target.full_name} has been deactivated.`
                                        : `${target.full_name} has been reactivated.`,
                                    )
                                  }
                                >
                                  {target.is_active ? "Deactivate" : "Reactivate"}
                                </Button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <p className="text-xs leading-relaxed text-gray-500">
          Admin = full workspace access including this page. Employee = personal
          dashboard and permitted modules. Super Admin accounts are protected and
          admins cannot change their own role or deactivate themselves.
        </p>
      </div>
    </AppShell>
  );
}
