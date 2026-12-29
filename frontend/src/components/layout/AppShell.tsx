import { useEffect, useState, type ReactNode } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { cn } from "@/lib/cn";
import { Logo } from "@/components/ui/Logo";
import { Avatar } from "@/components/ui/Avatar";
import { Building2, LogOut, Menu, X } from "@/components/ui/icons";
import { useAuth } from "@/auth/AuthContext";
import { ApiError, organizationApi, type OrganizationSettings } from "@/lib/api";
import {
  getAppNavItems,
  isAdminRole,
  planLabel,
  practicalRoleLabel,
} from "@/components/layout/navItems";

export interface NavItem {
  label: string;
  /** Every rendered item links to a real route — never a placeholder. */
  href: string;
  icon: ReactNode;
  badge?: string;
  /** Match the href exactly (dashboard) instead of nested routes. */
  end?: boolean;
  /** Optional sidebar section heading (full sidebar only). */
  group?: string;
}

export interface AppShellProps {
  /**
   * Navigation override for public showcase pages (Design System).
   * Authenticated pages omit this: the shell derives role-aware
   * navigation from the signed-in user.
   */
  navItems?: NavItem[];
  /**
   * Logout override. Defaults to clearing the session via the auth
   * context (the protected-route gate then redirects to /login).
   * Settings passes its own handler because it also navigates.
   */
  onLogout?: () => void;
  children: ReactNode;
  className?: string;
}

type OrgLoadState = "loading" | "ready" | "none" | "error";
type SidebarVariant = "full" | "rail";
type Viewport = "mobile" | "tablet" | "desktop";

/**
 * Current breakpoint bucket via matchMedia, so exactly one sidebar variant
 * (full / rail / drawer-only) exists in the DOM at a time — no duplicate
 * navigation trees for assistive technology to wade through.
 */
function viewportBucket(): Viewport {
  if (window.matchMedia("(min-width: 1024px)").matches) return "desktop";
  if (window.matchMedia("(min-width: 768px)").matches) return "tablet";
  return "mobile";
}

function useViewport(): Viewport {
  const [viewport, setViewport] = useState<Viewport>(viewportBucket);
  useEffect(() => {
    const queries = [
      window.matchMedia("(min-width: 1024px)"),
      window.matchMedia("(min-width: 768px)"),
    ];
    const onChange = () => setViewport(viewportBucket());
    onChange();
    queries.forEach((query) => query.addEventListener("change", onChange));
    return () => queries.forEach((query) => query.removeEventListener("change", onChange));
  }, []);
  return viewport;
}

/**
 * Application shell (redesign Stage 2): forest-green sidebar, slim topbar,
 * Paper content canvas.
 *
 * The shell is self-contained for authenticated pages: it reads the
 * signed-in user from the auth context (name + practical role) and loads
 * the caller's real organisation from `GET /organization` (name + stored
 * plan). Nothing is hard-coded — when no organisation is assigned the
 * sidebar says so honestly instead of inventing a workspace name.
 *
 * Page headings live in the page content (one Fraunces H1 per screen);
 * the topbar carries only navigation/account affordances, so no screen
 * shows its title twice.
 *
 * Responsive behaviour (one variant rendered at a time, via matchMedia):
 * - ≥ lg: full sidebar (logo, workspace, grouped nav, user card).
 * - md – < lg: icon rail (tooltips via `title`, aria-labels on links).
 * - < md: topbar brand + hamburger opening a slide-in drawer.
 */
export function AppShell({ navItems, onLogout, children, className }: AppShellProps) {
  const { user: authUser, logout: authLogout } = useAuth();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const viewport = useViewport();

  const [organization, setOrganization] = useState<OrganizationSettings | null>(null);
  const [orgLoadState, setOrgLoadState] = useState<OrgLoadState>("loading");

  // Real workspace identity from the backend — never a page-supplied constant.
  const authUserId = authUser?.id;
  useEffect(() => {
    if (!authUserId) return;
    let cancelled = false;
    setOrgLoadState("loading");
    organizationApi
      .getMy()
      .then((data) => {
        if (!cancelled) {
          setOrganization(data);
          setOrgLoadState("ready");
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setOrgLoadState(
            err instanceof ApiError && err.status === 404 ? "none" : "error",
          );
        }
      });
    return () => {
      cancelled = true;
    };
  }, [authUserId]);

  // Drawer hygiene: close on navigation, Escape, and lock body scroll.
  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (viewport !== "mobile") setMobileOpen(false);
  }, [viewport]);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [mobileOpen]);

  const isAdmin = authUser ? isAdminRole(authUser.role) : false;
  const effectiveNavItems = navItems ?? getAppNavItems(isAdmin);
  const handleLogout = onLogout ?? (() => void authLogout());
  const roleLabel = authUser ? practicalRoleLabel(authUser.role) : null;

  const workspaceTitle =
    orgLoadState === "ready" && organization
      ? `${organization.name} · ${planLabel(organization.plan)}`
      : orgLoadState === "none"
        ? "No workspace assigned"
        : orgLoadState === "error"
          ? "Workspace unavailable"
          : "WriteWise";

  const renderNav = (variant: SidebarVariant) => {
    let lastGroup: string | undefined;
    return effectiveNavItems.map((item, index) => {
      const showGroup = Boolean(item.group) && item.group !== lastGroup;
      lastGroup = item.group;
      const isRail = variant === "rail";
      return (
        <div key={`${item.href}-${item.label}`}>
          {showGroup &&
            (isRail ? (
              index > 0 && <div className="mx-4 my-3 h-px bg-white/10" aria-hidden="true" />
            ) : (
              <p
                className={cn(
                  "px-3.5 pb-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-sage/75",
                  index === 0 ? "pt-1" : "pt-4",
                )}
              >
                {item.group}
              </p>
            ))}
          <NavLink
            to={item.href}
            end={item.end}
            onClick={() => setMobileOpen(false)}
            aria-label={isRail ? item.label : undefined}
            title={isRail ? item.label : undefined}
            className={({ isActive }) =>
              cn(
                "flex items-center rounded-lg text-sm font-medium transition-colors",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sage",
                isRail ? "justify-center px-0 py-3" : "gap-3 px-3.5 py-2.5",
                isActive
                  ? "bg-white text-forest-800 shadow-sm"
                  : "text-sage hover:bg-white/10 hover:text-white",
              )
            }
          >
            <span className="shrink-0">{item.icon}</span>
            {!isRail && <span className="truncate">{item.label}</span>}
            {!isRail && item.badge && (
              <span className="ml-auto rounded-full bg-sage px-2 py-0.5 text-[11px] font-semibold text-forest-900">
                {item.badge}
              </span>
            )}
          </NavLink>
        </div>
      );
    });
  };

  const workspaceBlock = (
    <>
      <div className="flex items-start gap-2.5">
        <Building2 size={16} className="mt-0.5 shrink-0 text-sage" />
        <div className="min-w-0">
          {orgLoadState === "loading" ? (
            <>
              <span className="sr-only">Loading workspace details…</span>
              <div className="space-y-2" aria-hidden="true">
                <div className="h-3.5 w-28 animate-pulse rounded bg-white/15" />
                <div className="h-3 w-20 animate-pulse rounded bg-white/10" />
              </div>
            </>
          ) : orgLoadState === "ready" && organization ? (
            <>
              <p
                className="truncate text-sm font-semibold text-white"
                title={organization.name}
              >
                {organization.name}
              </p>
              <p
                className="truncate text-xs text-sage/85"
                title="Billing is not enabled yet — nothing is charged."
              >
                {planLabel(organization.plan)}
              </p>
            </>
          ) : orgLoadState === "none" ? (
            <>
              <p className="truncate text-sm font-semibold text-white">
                No workspace assigned
              </p>
              <p className="truncate text-xs text-sage/85">
                Ask an admin for access
              </p>
            </>
          ) : (
            <>
              <p className="truncate text-sm font-semibold text-white">
                Workspace unavailable
              </p>
              <p className="truncate text-xs text-sage/85">
                Details could not be loaded
              </p>
            </>
          )}
        </div>
      </div>
    </>
  );

  const sidebarContent = (variant: SidebarVariant, showClose: boolean) => {
    const isRail = variant === "rail";
    return (
      <div className="flex h-full flex-col">
        {isRail ? (
          <div className="flex justify-center px-2 pb-4 pt-5">
            <Logo variant="mark" tone="light" />
          </div>
        ) : (
          <div className="flex items-center justify-between px-5 pb-4 pt-5">
            <Logo tone="light" />
            {showClose && (
              <button
                type="button"
                autoFocus
                className="rounded-lg p-1.5 text-sage transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sage"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation"
              >
                <X size={20} />
              </button>
            )}
          </div>
        )}

        {authUser &&
          (isRail ? (
            <div
              className="mx-auto mb-4 flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-sage"
              title={workspaceTitle}
              role="img"
              aria-label={workspaceTitle}
            >
              <Building2 size={18} />
            </div>
          ) : (
            <div className="mx-4 mb-5 rounded-xl border border-white/10 bg-white/5 px-3.5 py-3">
              {workspaceBlock}
            </div>
          ))}

        <nav
          className={cn("flex-1 overflow-y-auto", isRail ? "px-2" : "px-3")}
          aria-label="Primary"
          {...(showClose ? { id: "mobile-nav" } : {})}
        >
          <div className="space-y-1">{renderNav(variant)}</div>
        </nav>

        {authUser &&
          (isRail ? (
            <div className="flex flex-col items-center gap-3 pb-4 pt-2">
              <Avatar
                name={authUser.full_name}
                size="md"
                className="ring-1 ring-white/25"
              />
              <button
                type="button"
                onClick={handleLogout}
                aria-label="Log out"
                title="Log out"
                className="rounded-lg p-2 text-sage transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sage"
              >
                <LogOut size={18} />
              </button>
            </div>
          ) : (
            <div className="mx-3 mb-3 flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 p-3">
              <Avatar
                name={authUser.full_name}
                size="md"
                className="shrink-0 ring-1 ring-white/25"
              />
              <div className="min-w-0 flex-1">
                <p
                  className="truncate text-sm font-semibold text-white"
                  title={authUser.full_name}
                >
                  {authUser.full_name}
                </p>
                <p className="truncate text-xs text-sage/85">{roleLabel}</p>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                aria-label="Log out"
                title="Log out"
                className="shrink-0 rounded-lg p-2 text-sage transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sage"
              >
                <LogOut size={18} />
              </button>
            </div>
          ))}
      </div>
    );
  };

  return (
    <div className={cn("flex min-h-screen bg-paper", className)}>
      {/* Full sidebar (desktop) */}
      {viewport === "desktop" && (
        <aside className="sticky top-0 flex h-screen w-[264px] shrink-0 bg-forest-700">
          {sidebarContent("full", false)}
        </aside>
      )}

      {/* Icon rail (tablet) */}
      {viewport === "tablet" && (
        <aside className="sticky top-0 flex h-screen w-[76px] shrink-0 bg-forest-700">
          {sidebarContent("rail", false)}
        </aside>
      )}

      {/* Mobile drawer */}
      {mobileOpen && viewport === "mobile" && (
        <div className="fixed inset-0 z-50 md:hidden" role="dialog" aria-modal="true" aria-label="Navigation">
          <button
            type="button"
            aria-label="Close navigation"
            className="absolute inset-0 h-full w-full animate-fade-in bg-forest-900/60"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="absolute inset-y-0 left-0 w-[280px] max-w-[85vw] animate-slide-in-left bg-forest-700 shadow-lift">
            {sidebarContent("full", true)}
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-stone-100 bg-white">
          <div className="flex h-16 items-center gap-3 px-4 sm:px-6 lg:px-8">
            <button
              type="button"
              className="rounded-lg p-2 text-ink-600 transition-colors hover:bg-paper-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-400 md:hidden"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
              aria-expanded={mobileOpen}
              aria-controls="mobile-nav"
            >
              <Menu size={20} />
            </button>

            {/* Mobile brand/workspace (sidebar is hidden below md) */}
            <div className="flex min-w-0 items-center gap-2.5 md:hidden">
              <Logo variant="mark" tone="dark" />
              <span
                className="truncate text-sm font-semibold text-ink-900"
                title={workspaceTitle}
              >
                {organization?.name ?? "WriteWise"}
              </span>
            </div>

            <div className="ml-auto flex items-center gap-1.5">
              {authUser && (
                <>
                  <Link
                    to="/settings"
                    className="flex items-center gap-2.5 rounded-full p-1 transition-colors hover:bg-paper-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-400 sm:pr-3"
                    aria-label="Account settings"
                  >
                    <Avatar
                      name={authUser.full_name}
                      size="sm"
                      className="ring-1 ring-stone-200"
                    />
                    <span className="hidden min-w-0 text-left leading-tight sm:block">
                      <span className="block max-w-[160px] truncate text-sm font-semibold text-ink-900">
                        {authUser.full_name}
                      </span>
                      <span className="block text-xs text-ink-400">
                        {roleLabel}
                      </span>
                    </span>
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    aria-label="Log out"
                    title="Log out"
                    className="rounded-lg p-2 text-ink-500 transition-colors hover:bg-paper-100 hover:text-ink-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-400 md:hidden"
                  >
                    <LogOut size={18} />
                  </button>
                </>
              )}
            </div>
          </div>
        </header>

        {/* Pages own their container width/padding; the shell stays neutral. */}
        <main className="w-full flex-1">{children}</main>
      </div>
    </div>
  );
}
