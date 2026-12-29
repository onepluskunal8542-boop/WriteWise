import type { NavItem } from "./AppShell";
import {
  BarChart3,
  FileText,
  Layers,
  LayoutDashboard,
  Settings,
  Sparkles,
  Users,
} from "@/components/ui/icons";

/**
 * Shared app navigation for authenticated pages (Phase 3 MVP).
 * Every entry links to a real route. The Users entry appears only for
 * Admin-level practical roles.
 */
export function getAppNavItems(isAdmin: boolean): NavItem[] {
  return [
    { label: "Dashboard", href: "/app", icon: <LayoutDashboard size={18} /> },
    { label: "AI Writing", href: "/app/write", icon: <Sparkles size={18} /> },
    { label: "My Documents", href: "/app/documents", icon: <FileText size={18} /> },
    { label: "Templates", href: "/app/templates", icon: <Layers size={18} /> },
    { label: "Analytics", href: "/app/analytics", icon: <BarChart3 size={18} /> },
    ...(isAdmin
      ? [{ label: "Users", href: "/admin/users", icon: <Users size={18} /> }]
      : []),
    { label: "Settings", href: "/settings", icon: <Settings size={18} /> },
  ];
}

/** Display label for the practical MVP role of a stored enum role. */
export function practicalRoleLabel(role: string): string {
  if (role === "super_admin") return "Super Admin";
  if (role === "org_admin") return "Admin";
  return "Employee";
}

export function isAdminRole(role: string): boolean {
  return role === "super_admin" || role === "org_admin";
}
