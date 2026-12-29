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
 * Shared app navigation for authenticated pages.
 * Every entry links to a real route. The Users entry appears only for
 * Admin-level practical roles. Items carry a `group` so the full sidebar
 * can render quiet section headings (Workspace / Admin / Account).
 */
export function getAppNavItems(isAdmin: boolean): NavItem[] {
  return [
    {
      label: "Dashboard",
      href: "/app",
      icon: <LayoutDashboard size={18} />,
      end: true,
      group: "Workspace",
    },
    {
      label: "AI Writing",
      href: "/app/write",
      icon: <Sparkles size={18} />,
      group: "Workspace",
    },
    {
      label: "My Documents",
      href: "/app/documents",
      icon: <FileText size={18} />,
      group: "Workspace",
    },
    {
      label: "Templates",
      href: "/app/templates",
      icon: <Layers size={18} />,
      group: "Workspace",
    },
    {
      label: "Analytics",
      href: "/app/analytics",
      icon: <BarChart3 size={18} />,
      group: "Workspace",
    },
    ...(isAdmin
      ? [
          {
            label: "Users",
            href: "/admin/users",
            icon: <Users size={18} />,
            group: "Admin",
          },
        ]
      : []),
    {
      label: "Settings",
      href: "/settings",
      icon: <Settings size={18} />,
      group: "Account",
    },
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

/**
 * Stored plan ids presented honestly: billing is not enabled in preview,
 * so the sidebar never shows a bare "Trial" pill or implies a paid plan.
 */
const PLAN_LABELS: Record<string, string> = {
  free_trial: "Free (preview)",
  starter: "Starter (preview)",
  growth: "Professional (preview)",
  enterprise: "Team (preview)",
};

export function planLabel(plan: string): string {
  return PLAN_LABELS[plan] ?? plan;
}
