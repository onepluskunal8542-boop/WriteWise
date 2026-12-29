import { Routes, Route, Navigate } from "react-router-dom";
import Landing from "./pages/Landing";
import Pricing from "./pages/Pricing";
import DesignSystem from "./pages/DesignSystem";
import Login from "./pages/auth/Login";
import Register from "./pages/auth/Register";
import ForgotPassword from "./pages/auth/ForgotPassword";
import ResetPassword from "./pages/auth/ResetPassword";
import { lazy, Suspense } from "react";
import Dashboard from "./pages/Dashboard";
import AiStudio from "./pages/AiStudio";
import Documents from "./pages/Documents";
import Templates from "./pages/Templates";

// TipTap editor is sizeable — load it (and ProseMirror) only on the
// document editor route.
const DocumentEditor = lazy(() => import("./pages/DocumentEditor"));
// Recharts is sizeable — load the analytics page (and charts) on demand.
const Analytics = lazy(() => import("./pages/Analytics"));
import Settings from "./pages/Settings";
import AdminUsers from "./pages/AdminUsers";
import { ProtectedRoute, PublicOnlyRoute } from "./components/auth/ProtectedRoute";

/**
 * Route map:
 * - Public: `/`, `/design-system`, and the password-reset page (the emailed
 *   token is the credential, so it stays reachable while signed in).
 * - Public-only: login / register / forgot-password (signed-in users are
 *   redirected onward instead of seeing the forms again).
 * - Protected: `/app` dashboard, `/app/write` AI Writing Studio,
 *   `/settings` profile, and `/admin/users` (admin-level practical roles
 *   only; the backend enforces this too).
 */
export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/pricing" element={<Pricing />} />
      <Route path="/design-system" element={<DesignSystem />} />
      <Route
        path="/login"
        element={
          <PublicOnlyRoute>
            <Login />
          </PublicOnlyRoute>
        }
      />
      <Route
        path="/register"
        element={
          <PublicOnlyRoute>
            <Register />
          </PublicOnlyRoute>
        }
      />
      <Route
        path="/forgot-password"
        element={
          <PublicOnlyRoute>
            <ForgotPassword />
          </PublicOnlyRoute>
        }
      />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route
        path="/app"
        element={
          <ProtectedRoute>
            <Dashboard />
          </ProtectedRoute>
        }
      />
      <Route
        path="/app/write"
        element={
          <ProtectedRoute>
            <AiStudio />
          </ProtectedRoute>
        }
      />
      <Route
        path="/app/documents"
        element={
          <ProtectedRoute>
            <Documents />
          </ProtectedRoute>
        }
      />
      <Route
        path="/app/documents/:id"
        element={
          <ProtectedRoute>
            <Suspense
              fallback={
                <div className="min-h-screen bg-cream px-6 py-10 text-sm text-gray-500">
                  Loading editor…
                </div>
              }
            >
              <DocumentEditor />
            </Suspense>
          </ProtectedRoute>
        }
      />
      <Route
        path="/app/templates"
        element={
          <ProtectedRoute>
            <Templates />
          </ProtectedRoute>
        }
      />
      <Route
        path="/app/analytics"
        element={
          <ProtectedRoute>
            <Suspense
              fallback={
                <div className="min-h-screen bg-cream px-6 py-10 text-sm text-gray-500">
                  Loading analytics…
                </div>
              }
            >
              <Analytics />
            </Suspense>
          </ProtectedRoute>
        }
      />
      <Route
        path="/settings"
        element={
          <ProtectedRoute>
            <Settings />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/users"
        element={
          <ProtectedRoute>
            <AdminUsers />
          </ProtectedRoute>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
