import { useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "@/auth/AuthContext";
import { AuthLayout } from "@/components/layout/AuthLayout";
import { AuthAlert } from "@/components/auth/AuthAlerts";
import { safeInternalPath } from "@/components/auth/ProtectedRoute";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Lock, Mail, Users } from "@/components/ui/icons";
import { ApiError } from "@/lib/api";
import { isValidEmail, passwordPolicyErrors } from "@/lib/validation";

interface FieldErrors {
  full_name?: string;
  email?: string;
  password?: string;
  confirm_password?: string;
  accept_terms?: string;
}

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const redirect = safeInternalPath(params.get("redirect"));

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (submitting) return;

    const errors: FieldErrors = {};
    if (fullName.trim().length < 2) errors.full_name = "Please enter your full name.";
    if (!email.trim()) errors.email = "Please enter your email address.";
    else if (!isValidEmail(email)) errors.email = "Please enter a valid email address.";
    const policy = passwordPolicyErrors(password);
    if (policy.length > 0) errors.password = policy.join(" ");
    if (!confirmPassword) errors.confirm_password = "Please confirm your password.";
    else if (confirmPassword !== password)
      errors.confirm_password = "Passwords do not match.";
    if (!acceptTerms)
      errors.accept_terms = "Please accept the terms and conditions to continue.";
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setFormError(null);
    setSubmitting(true);
    try {
      await register({
        full_name: fullName.trim(),
        email: email.trim(),
        password,
        confirm_password: confirmPassword,
        accept_terms: acceptTerms,
      });
      navigate(redirect ?? "/app", { replace: true });
    } catch (err) {
      setFormError(
        err instanceof ApiError
          ? err.message
          : "Unable to create your account right now. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Start with an individual account. Organisation onboarding arrives in the next phase."
      footer={
        <>
          Already have an account?{" "}
          <Link
            to={redirect ? `/login?redirect=${encodeURIComponent(redirect)}` : "/login"}
            className="font-semibold text-forest-600 hover:text-forest-700"
          >
            Sign in
          </Link>
        </>
      }
    >
      {formError && <AuthAlert message={formError} className="mb-5" />}

      <form onSubmit={onSubmit} noValidate className="space-y-5">
        <Input
          label="Full name"
          type="text"
          autoComplete="name"
          placeholder="Priya Sharma"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          error={fieldErrors.full_name}
          leftIcon={<Users size={16} />}
        />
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
          autoComplete="new-password"
          placeholder="Create a password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={fieldErrors.password}
          hint="At least 8 characters, including a letter and a number."
          leftIcon={<Lock size={16} />}
        />
        <Input
          label="Confirm password"
          type="password"
          autoComplete="new-password"
          placeholder="Repeat your password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          error={fieldErrors.confirm_password}
          leftIcon={<Lock size={16} />}
        />

        <div>
          <label className="flex cursor-pointer items-start gap-2.5 text-sm text-ink-600">
            <input
              type="checkbox"
              checked={acceptTerms}
              onChange={(e) => setAcceptTerms(e.target.checked)}
              className="mt-0.5 h-4 w-4 shrink-0 rounded border-stone-300 accent-forest-500"
            />
            <span>
              I agree to the{" "}
              <span className="font-semibold text-ink-900">Terms and Conditions</span> and{" "}
              <span className="font-semibold text-ink-900">Privacy Policy</span>.
            </span>
          </label>
          {fieldErrors.accept_terms && (
            <p className="mt-1.5 text-sm text-red-600">{fieldErrors.accept_terms}</p>
          )}
        </div>

        <Button type="submit" size="lg" fullWidth loading={submitting} disabled={submitting}>
          Create account
        </Button>
      </form>
    </AuthLayout>
  );
}
