import type { ReactNode } from "react";
import { Navigate, useLocation, useSearchParams } from "react-router-dom";
import { useAuth } from "@/auth/AuthContext";
import { Logo } from "@/components/ui/Logo";

/**
 * Only internal absolute paths are honoured as post-login destinations,
 * preventing open-redirect abuse via a crafted `?redirect=` parameter.
 */
export function safeInternalPath(value: string | null | undefined): string | null {
  if (!value) return null;
  if (!value.startsWith("/") || value.startsWith("//")) return null;
  return value;
}

function AuthLoading() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-6 bg-paper px-4">
      <Logo />
      <svg className="h-8 w-8 animate-spin text-forest-500" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
        <path className="opacity-90" fill="currentColor" d="M4 12a8 8 0 0 1 8-8v4a4 4 0 0 0-4 4H4z" />
      </svg>
      <p className="text-sm text-gray-500">Checking your session…</p>
    </div>
  );
}

/**
 * Gate for authenticated pages. While the initial session restore is in
 * flight a loading screen shows (no flash of login); unauthenticated users
 * are sent to /login with their intended destination preserved.
 */
export function ProtectedRoute({ children }: { children: ReactNode }) {
  const { status } = useAuth();
  const location = useLocation();

  if (status === "loading") return <AuthLoading />;
  if (status === "unauthenticated") {
    const destination = encodeURIComponent(location.pathname + location.search);
    return (
      <Navigate
        to={`/login?redirect=${destination}`}
        replace
        state={{ reason: "session-expired" }}
      />
    );
  }
  return <>{children}</>;
}

/**
 * Gate for public auth pages (login/register/forgot): already-authenticated
 * users skip straight to their destination instead of seeing the forms.
 */
export function PublicOnlyRoute({ children }: { children: ReactNode }) {
  const { status } = useAuth();
  const [params] = useSearchParams();

  if (status === "loading") return <AuthLoading />;
  if (status === "authenticated") {
    return <Navigate to={safeInternalPath(params.get("redirect")) ?? "/app"} replace />;
  }
  return <>{children}</>;
}
