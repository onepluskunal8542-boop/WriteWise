import { useState, type ReactNode } from "react";
import { NavLink } from "react-router-dom";
import { cn } from "@/lib/cn";
import { Logo } from "@/components/ui/Logo";
import { Avatar } from "@/components/ui/Avatar";
import { LogOut, Menu, X, Globe } from "@/components/ui/icons";

export interface NavItem {
  label: string;
  /** Every rendered item links to a real route — never a placeholder. */
  href: string;
  icon: ReactNode;
  badge?: string;
}

/**
 * Application shell: deep-navy sidebar + white topbar + cream content area.
 * Navigation is data-driven (`navItems`) so role-based visibility needs no
 * restructuring. The sidebar collapses to a drawer on mobile/tablet.
 */
export interface AppShellProps {
  title: string;
  subtitle?: string;
  navItems: NavItem[];
  userName?: string;
  userRoleLabel?: string;
  workspaceName?: string;
  /** Optional logout handler rendered in the sidebar user card. */
  onLogout?: () => void;
  children: ReactNode;
  className?: string;
}

export function AppShell({
  title,
  subtitle,
  navItems,
  userName = "Priya Sharma",
  userRoleLabel = "Organisation Admin",
  workspaceName = "Acme Corp",
  onLogout,
  children,
  className,
}: AppShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between px-5 py-5">
        <Logo tone="light" />
        <button
          type="button"
          className="rounded-lg p-1.5 text-navy-200 hover:bg-navy-800 hover:text-white lg:hidden"
          onClick={() => setMobileOpen(false)}
          aria-label="Close navigation"
        >
          <X size={20} />
        </button>
      </div>

      <div className="mx-4 mb-5 flex items-center gap-2.5 rounded-xl bg-navy-800/70 px-3.5 py-2.5 text-sm text-navy-100">
        <Globe size={16} className="shrink-0 text-peach-400" />
        <span className="truncate font-medium">{workspaceName}</span>
        <span className="ml-auto rounded-full bg-peach-500 px-2 py-0.5 text-[11px] font-semibold text-white">
          Trial
        </span>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3" aria-label="Primary">
        {navItems.map((item) => (
            <NavLink
              key={item.href}
              to={item.href}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                cn(
                  "flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors",
                  isActive
                    ? "bg-navy-800 text-white shadow-sm"
                    : "text-navy-200 hover:bg-navy-800/60 hover:text-white",
                )
              }
            >
              <span className="shrink-0">{item.icon}</span>
              <span className="truncate">{item.label}</span>
              {item.badge && (
                <span className="ml-auto rounded-full bg-navy-700 px-2 py-0.5 text-[11px] font-semibold text-navy-100">
                  {item.badge}
                </span>
              )}
            </NavLink>
        ))}
      </nav>

      <div className="m-3 flex items-center gap-3 rounded-2xl bg-navy-800/70 p-3">
        <Avatar name={userName} size="md" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-white">{userName}</p>
          <p className="truncate text-xs text-navy-200">{userRoleLabel}</p>
        </div>
        {onLogout && (
          <button
            type="button"
            onClick={onLogout}
            aria-label="Log out"
            title="Log out"
            className="shrink-0 rounded-lg p-2 text-navy-200 transition-colors hover:bg-navy-800 hover:text-white"
          >
            <LogOut size={18} />
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className={cn("min-h-screen bg-cream lg:flex", className)}>
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-screen w-72 shrink-0 bg-navy-900 lg:block">
        {sidebar}
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true">
          <button
            type="button"
            aria-label="Close navigation"
            className="absolute inset-0 h-full w-full bg-navy-950/50"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="absolute inset-y-0 left-0 w-72 bg-navy-900 shadow-card-hover">
            {sidebar}
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-navy-100 bg-white/90 backdrop-blur">
          <div className="flex items-center gap-3 px-4 py-3 sm:px-6 lg:px-8">
            <button
              type="button"
              className="rounded-lg p-2 text-navy-700 hover:bg-navy-50 lg:hidden"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
            >
              <Menu size={20} />
            </button>
            <div className="min-w-0">
              <h1 className="truncate font-display text-lg font-semibold text-navy-900">
                {title}
              </h1>
              {subtitle && (
                <p className="hidden text-sm text-gray-500 sm:block">{subtitle}</p>
              )}
            </div>
            <Avatar name={userName} size="md" className="ml-auto" />
          </div>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
