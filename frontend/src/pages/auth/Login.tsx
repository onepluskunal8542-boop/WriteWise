import { useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "@/auth/AuthContext";
import { AuthLayout } from "@/components/layout/AuthLayout";
import { AuthAlert } from "@/components/auth/AuthAlerts";
import { safeInternalPath } from "@/components/auth/ProtectedRoute";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Lock, Mail } from "@/components/ui/icons";
import { ApiError } from "@/lib/api";
import { isValidEmail } from "@/lib/validation";

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const redirect = safeInternalPath(params.get("redirect"));
  const sessionExpired =
    (location.state as { reason?: string } | null)?.reason === "session-expired";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (submitting) return;

    const errors: { email?: string; password?: string } = {};
    if (!email.trim()) errors.email = "Please enter your email address.";
    else if (!isValidEmail(email)) errors.email = "Please enter a valid email address.";
    if (!password) errors.password = "Please enter your password.";
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setFormError(null);
    setSubmitting(true);
    try {
      await login(email.trim(), password, rememberMe);
      navigate(redirect ?? "/app", { replace: true });
    } catch (err) {
      setFormError(
        err instanceof ApiError
          ? err.message
          : "Unable to sign in right now. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in to your WriteWise account to continue writing."
      footer={
        <>
          New to WriteWise?{" "}
          <Link
            to={redirect ? `/register?redirect=${encodeURIComponent(redirect)}` : "/register"}
            className="font-semibold text-forest-600 hover:text-forest-700"
          >
            Create an account
          </Link>
        </>
      }
    >
      {sessionExpired && !formError && (
        <AuthAlert
          tone="warning"
          message="Your session has expired. Please sign in again."
          className="mb-5"
        />
      )}
      {formError && <AuthAlert message={formError} className="mb-5" />}

      <form onSubmit={onSubmit} noValidate className="space-y-5">
        <Input
          label="Work email"
          type="email"
          autoComplete="email"
          placeholder="you@company.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={fieldErrors.email}
          leftIcon={<Mail size={16} />}
        />
        <Input
          label="Password"
          type="password"
          autoComplete="current-password"
          placeholder="Your password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={fieldErrors.password}
          leftIcon={<Lock size={16} />}
        />

        <div className="flex items-center justify-between gap-4">
          <label className="flex cursor-pointer items-center gap-2 text-sm text-ink-600">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="h-4 w-4 rounded border-stone-300 accent-forest-500"
            />
            Remember me
          </label>
          <Link
            to="/forgot-password"
            className="text-sm font-semibold text-forest-600 hover:text-forest-700"
          >
            Forgot password?
          </Link>
        </div>

        <Button type="submit" size="lg" fullWidth loading={submitting} disabled={submitting}>
          Sign in
        </Button>
      </form>
    </AuthLayout>
  );
}
