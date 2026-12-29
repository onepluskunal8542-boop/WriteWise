"""Email service abstraction (Phase 2).

Delivery is selected by `EMAIL_BACKEND`:

- `console` — development only. Logs the fully composed email (including the
  reset link) to the server log so local flows can be exercised end to end.
  Hard-disabled in production: it logs a warning and sends nothing.
- `smtp` — real delivery via stdlib `smtplib` using the `SMTP_*` settings.
  No credentials are embedded in code; unconfigured SMTP fails closed
  (returns False, logs an error) rather than pretending to send.

Reset tokens are never written to logs by the SMTP backend or the auth
service — the console backend is the single, explicitly development-only
exception, and it refuses to run in production.
"""
from __future__ import annotations

import logging
import smtplib
from email.message import EmailMessage
from email.utils import formataddr
from typing import Protocol

from app.core.config import settings

logger = logging.getLogger("writewise.email")


class EmailService(Protocol):
    def send_password_reset(
        self, *, to_email: str, to_name: str, reset_url: str
    ) -> bool:
        """Send a password-reset email. Returns True only if actually sent."""
        ...


def _reset_email_body(to_name: str, reset_url: str) -> str:
    return (
        f"Hi {to_name},\n\n"
        "We received a request to reset your WriteWise password.\n\n"
        f"Reset your password: {reset_url}\n\n"
        f"This link expires in {settings.PASSWORD_RESET_TOKEN_EXPIRE_MINUTES} minutes "
        "and can be used once.\n"
        "If you did not request this, you can safely ignore this email — "
        "your password will not change.\n\n"
        "— WriteWise\nWrite Better. Communicate Smarter."
    )


class ConsoleEmailService:
    """Development-only email backend: writes the email to the server log."""

    def send_password_reset(
        self, *, to_email: str, to_name: str, reset_url: str
    ) -> bool:
        if settings.is_production:
            logger.warning(
                "Console email backend is disabled in production; "
                "password-reset email for %s was NOT sent. Configure EMAIL_BACKEND=smtp.",
                to_email,
            )
            return False
        logger.info(
            "Password reset email (console delivery — development only)\n"
            "To: %s <%s>\nSubject: Reset your WriteWise password\n\n%s",
            to_name,
            to_email,
            _reset_email_body(to_name, reset_url),
        )
        return True


class SmtpEmailService:
    """SMTP delivery using SMTP_HOST/PORT/USERNAME/PASSWORD/FROM_* settings."""

    def send_password_reset(
        self, *, to_email: str, to_name: str, reset_url: str
    ) -> bool:
        if not settings.SMTP_HOST:
            logger.error(
                "EMAIL_BACKEND=smtp but SMTP_HOST is not configured; "
                "password-reset email for %s was NOT sent.",
                to_email,
            )
            return False
        message = EmailMessage()
        message["From"] = formataddr(
            (settings.SMTP_FROM_NAME, settings.SMTP_FROM_EMAIL)
        )
        message["To"] = formataddr((to_name, to_email))
        message["Subject"] = "Reset your WriteWise password"
        message.set_content(_reset_email_body(to_name, reset_url))
        try:
            with smtplib.SMTP(
                settings.SMTP_HOST, settings.SMTP_PORT, timeout=15
            ) as server:
                if settings.SMTP_USE_TLS:
                    server.starttls()
                if settings.SMTP_USERNAME:
                    server.login(settings.SMTP_USERNAME, settings.SMTP_PASSWORD)
                server.send_message(message)
            return True
        except Exception:
            # Never log the message body / reset URL on failure.
            logger.exception(
                "Failed to send password-reset email to %s via SMTP", to_email
            )
            return False


def get_email_service() -> EmailService:
    if settings.EMAIL_BACKEND.lower() == "smtp":
        return SmtpEmailService()
    return ConsoleEmailService()
