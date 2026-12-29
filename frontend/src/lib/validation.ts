/**
 * Client-side mirrors of the backend validation rules (UX feedback only —
 * the backend remains the authority and re-validates everything).
 */

export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidEmail(value: string): boolean {
  return EMAIL_PATTERN.test(value.trim());
}

/** Mirrors `validate_password_policy` in backend/app/core/security.py. */
export function passwordPolicyErrors(password: string): string[] {
  const errors: string[] = [];
  if (password.length < 8) {
    errors.push("Password must be at least 8 characters long.");
  }
  if (new TextEncoder().encode(password).length > 72) {
    errors.push("Password is too long.");
  }
  if (!/[A-Za-z]/.test(password)) {
    errors.push("Password must contain at least one letter.");
  }
  if (!/\d/.test(password)) {
    errors.push("Password must contain at least one digit.");
  }
  return errors;
}
