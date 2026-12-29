import { useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { AuthLayout } from "@/components/layout/AuthLayout";
import { AuthAlert } from "@/components/auth/AuthAlerts";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { CheckCircle, Lock } from "@/components/ui/icons";
import { ApiError, authApi } from "@/lib/api";
import { passwordPolicyErrors } from "@/lib/validation";

export default function ResetPassword() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const token = params.get("token") ?? "";

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<{
    new_password?: string;
    confirm_password?: string;
  }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (submitting) return;

    const errors: { new_password?: string; confirm_password?: string } = {};
    const policy = passwordPolicyErrors(newPassword);
    if (policy.length > 0) errors.new_password = policy.join(" ");
    if (!confirmPassword) errors.confirm_password = "Please confirm your new password.";
    else if (confirmPassword !== newPassword)
      errors.confirm_password = "Passwords do not match.";
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setFormError(null);
    setSubmitting(true);
    try {
      await authApi.resetPassword({
        token,
        new_password: newPassword,
        confirm_password: confirmPassword,
      });
      setDone(true);
    } catch (err) {
      setFormError(
        err instanceof ApiError
          ? err.message
          : "Unable to reset your password right now. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (done) {
    return (
      <AuthLayout
        title="Password reset"
        subtitle="Your password has been changed successfully. All previous sessions were signed out."
      >
        <div className="rounded-2xl bg-paper-100 p-5 text-center">
          <CheckCircle size={36} className="mx-auto text-green-600" />
          <p className="mt-3 text-sm leading-relaxed text-ink-600">
            You can now sign in with your new password.
          </p>
        </div>
        <Button
          size="lg"
          fullWidth
          className="mt-6"
          onClick={() => navigate("/login", { replace: true })}
        >
          Continue to sign in
        </Button>
      </AuthLayout>
    );
  }

  if (!token) {
    return (
      <AuthLayout
        title="Invalid reset link"
        subtitle="This password reset link is incomplete. Please request a new one."
        footer={
          <Link
            to="/forgot-password"
            className="font-semibold text-forest-600 hover:text-forest-700"
          >
            Request a new reset link
          </Link>
        }
      >
        <AuthAlert message="This password reset link is invalid or has expired." />
        <Link to="/forgot-password" className="mt-6 block">
          <Button variant="secondary" fullWidth>
            Request a new reset link
          </Button>
        </Link>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Set a new password"
      subtitle="Choose a new password for your WriteWise account."
    >
      {formError && <AuthAlert message={formError} className="mb-5" />}
      <form onSubmit={onSubmit} noValidate className="space-y-5">
        <Input
          label="New password"
          type="password"
          autoComplete="new-password"
          placeholder="Create a new password"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          error={fieldErrors.new_password}
          hint="At least 8 characters, including a letter and a number."
          leftIcon={<Lock size={16} />}
        />
        <Input
          label="Confirm new password"
          type="password"
          autoComplete="new-password"
          placeholder="Repeat your new password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          error={fieldErrors.confirm_password}
          leftIcon={<Lock size={16} />}
        />
        <Button type="submit" size="lg" fullWidth loading={submitting} disabled={submitting}>
          Reset password
        </Button>
        <p className="text-center text-sm text-gray-500">
          Link expired or already used?{" "}
          <Link to="/forgot-password" className="font-semibold text-forest-600 hover:text-forest-700">
            Request a new link
          </Link>
        </p>
      </form>
    </AuthLayout>
  );
}
