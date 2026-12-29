import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { AuthLayout } from "@/components/layout/AuthLayout";
import { AuthAlert } from "@/components/auth/AuthAlerts";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { CheckCircle, Mail, Send } from "@/components/ui/icons";
import { ApiError, authApi } from "@/lib/api";
import { isValidEmail } from "@/lib/validation";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState<string | undefined>(undefined);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  // Present only in local development (no SMTP configured) — see backend docs.
  const [devResetToken, setDevResetToken] = useState<string | null>(null);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (submitting) return;
    if (!email.trim()) {
      setEmailError("Please enter your email address.");
      return;
    }
    if (!isValidEmail(email)) {
      setEmailError("Please enter a valid email address.");
      return;
    }
    setEmailError(undefined);
    setFormError(null);
    setSubmitting(true);
    try {
      const data = await authApi.forgotPassword(email.trim());
      setDevResetToken(data.dev_reset_token ?? null);
      setSent(true);
    } catch (err) {
      setFormError(
        err instanceof ApiError
          ? err.message
          : "Unable to process your request right now. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (sent) {
    return (
      <AuthLayout
        title="Check your email"
        subtitle="If an account exists for this email address, a password reset link has been sent."
        footer={
          <Link to="/login" className="font-semibold text-forest-600 hover:text-forest-700">
            Back to sign in
          </Link>
        }
      >
        <div className="rounded-2xl bg-paper-100 p-5 text-center">
          <CheckCircle size={36} className="mx-auto text-forest-600" />
          <p className="mt-3 text-sm leading-relaxed text-ink-600">
            The link expires in 60 minutes and can be used once. If you don&apos;t
            see the email, check your spam folder.
          </p>
        </div>

        {devResetToken && (
          <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
            <p className="font-semibold">Development mode</p>
            <p className="mt-1 leading-relaxed">
              No email server is configured locally, so instead of an email you
              can continue with this development reset link:
            </p>
            <Link
              to={`/reset-password?token=${encodeURIComponent(devResetToken)}`}
              className="mt-2 inline-block font-semibold text-forest-700 underline underline-offset-2 hover:text-forest-600"
            >
              Continue to reset password
            </Link>
          </div>
        )}

        <Link to="/login" className="mt-6 block">
          <Button variant="secondary" fullWidth>
            Back to sign in
          </Button>
        </Link>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Forgot password?"
      subtitle="Enter the email address you registered with and we'll send you a link to reset it."
      footer={
        <>
          Remembered it?{" "}
          <Link to="/login" className="font-semibold text-forest-600 hover:text-forest-700">
            Sign in
          </Link>
        </>
      }
    >
      {formError && <AuthAlert message={formError} className="mb-5" />}
      <form onSubmit={onSubmit} noValidate className="space-y-5">
        <Input
          label="Work email"
          type="email"
          autoComplete="email"
          placeholder="you@company.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={emailError}
          leftIcon={<Mail size={16} />}
        />
        <Button
          type="submit"
          size="lg"
          fullWidth
          loading={submitting}
          disabled={submitting}
          leftIcon={<Send size={16} />}
        >
          Send reset link
        </Button>
      </form>
    </AuthLayout>
  );
}
