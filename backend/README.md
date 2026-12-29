# WriteWise — Backend (FastAPI)

Async Python API service for the WriteWise SaaS platform.

## Stack

- **FastAPI** (async) + **Uvicorn**
- **SQLAlchemy 2.0** (async) + **asyncpg** (PostgreSQL)
- **Pydantic / Pydantic-Settings** for validation & config
- **Alembic** for migrations
- **python-jose** + **passlib/bcrypt** for JWT & password hashing

## Setup

```bash
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env          # adjust SECRET_KEY etc.
```

## Run

```bash
uvicorn app.main:app --reload --port 8000
# Docs: http://localhost:8000/docs
```

## Test

```bash
pytest -q
```

Tests validate the API smoke endpoints and the ORM model layer using an
in-memory SQLite database, so they run without a live PostgreSQL instance.

## Database (PostgreSQL)

Set `DATABASE_URL` in `.env`, e.g.:

```
DATABASE_URL=postgresql+asyncpg://writewise:writewise@localhost:5432/writewise
```

Apply the committed Phase 1 initial migration (verified against PostgreSQL 17.12 —
upgrade, ORM round-trip, downgrade, upgrade):

```bash
alembic upgrade head      # organizations, users (+ userrole ENUM)
alembic downgrade base    # full rollback, incl. ENUM type cleanup
```

Generate further revisions with `alembic revision --autogenerate -m "..."`
against a reachable database.

## Authentication (Phase 2)

Complete, production-minded authentication under `/api/v1/auth`:

| Endpoint | Description |
|---|---|
| `POST /auth/register` | Create an individual account (EMPLOYEE, no organisation yet) + auto-login |
| `POST /auth/login` | Verify credentials; generic errors, lockout after repeated failures |
| `POST /auth/logout` | Revoke the server-side session, clear cookies (idempotent) |
| `POST /auth/refresh` | Rotate the refresh token, issue a new access token (CSRF-protected) |
| `GET /auth/me` | Current user profile for a valid Bearer access token |
| `POST /auth/forgot-password` | Always-generic response; single-use hashed reset token via email service |
| `POST /auth/reset-password` | Consume token, set new password, revoke all sessions |

Token architecture:

- **Access tokens**: JWTs, 15 minutes (`ACCESS_TOKEN_EXPIRE_MINUTES`), bound to a
  server-side session via the `sid` claim so revocation is instant. Held in
  browser memory only.
- **Refresh tokens**: opaque, stored as SHA-256 hashes (`refresh_tokens` table),
  delivered in an HttpOnly cookie (`ww_refresh_token`, path `/api/v1/auth`),
  rotated on every use. Replaying a rotated token revokes the whole session
  family (theft detection). Absolute session cap: `SESSION_ABSOLUTE_EXPIRE_DAYS`.
- **CSRF**: cookie-authenticated calls (refresh/logout without a Bearer header)
  must echo the `ww_csrf_token` cookie as the `X-CSRF-Token` header.
- **Abuse controls**: per-IP rate limits on auth endpoints (per-process in-memory
  store — swap for Redis when scaling out), account lockout after
  `LOGIN_LOCKOUT_THRESHOLD` failures, timing-equalised login errors.

Email: `EMAIL_BACKEND=console` (development only — logs the message, never in
production) or `smtp` with the `SMTP_*` settings. Without SMTP credentials no
email is sent and the API never claims otherwise; in development the
forgot-password response additionally carries a gated `dev_reset_token` so the
flow is testable locally. It is absent in staging/production, when `DEBUG` is
off, or when a real email backend is configured.

Migrations: `8040a6836972` (Phase 1 initial schema) → `facc1225a682` (Phase 2:
`auth_sessions`, `refresh_tokens`, `password_reset_tokens`, user lockout
columns). Verified on PostgreSQL 17.12 (upgrade → downgrade → upgrade).

Required production env: strong `SECRET_KEY`, reachable `DATABASE_URL` (with
SSL per deployment policy), `COOKIE_SECURE=true` if not behind the production
default, and SMTP settings if email delivery is enabled. Full list in
`.env.example`.

## Dashboard & Basic User Roles (Phase 3)

No schema change/migration: two practical MVP roles map onto the stored enum —
Admin = `SUPER_ADMIN`/`ORG_ADMIN`, Employee = `MANAGER`/`EMPLOYEE`
(`app/models/user.py` helpers). All endpoints require auth; `/admin/*` also
requires an Admin-level role (403 otherwise, enforced backend-side).

| Endpoint | Description |
|---|---|
| `GET /api/v1/dashboard/summary` | Current user (`role`, `practical_role`, `is_admin`), stats and recent activity. Document metrics are explicit demo placeholders (`is_demo=true`) until the documents/AI phases. |
| `PATCH /api/v1/auth/me` | Update display name (`full_name`, 2–200 chars); returns `UserProfile`. |
| `GET /api/v1/admin/users?search=` | Admin-only real DB user list (name/email/role/practical role/status/joined); case-insensitive search on name/email. |
| `PATCH /api/v1/admin/users/{id}/role` | Admin-only; body `{"role": "admin"\|"employee"}` → stores `ORG_ADMIN`/`EMPLOYEE`. |
| `PATCH /api/v1/admin/users/{id}/status` | Admin-only; body `{"is_active": bool}` (deactivation blocks login). |

Guards (400): admins cannot change their own role or deactivate themselves,
cannot modify SUPER_ADMIN accounts, and cannot demote/deactivate the last
remaining admin. Unknown user → 404.

Seed demo accounts (development only; refused in production; idempotent):

```bash
python -m app.seed   # admin@writewise.example / employee@writewise.example, password DemoPass1
```

Tests: `pytest -q` — 77 tests (Phase 1 health, Phase 2 auth, Phase 3
dashboard/admin/profile, Phase 4 AI). See `tests/test_auth.py`,
`tests/test_dashboard_admin.py` and `tests/test_ai.py`.

## AI Writing Assistant (Phase 4)

`POST /api/v1/ai/assist` (auth required, per-user rate-limited, max
`AI_MAX_INPUT_CHARS` characters) runs one writing operation through a
server-side provider; `GET /api/v1/ai/status` reports the active mode
without exposing credentials. Operations: `grammar`, `improve`, `rewrite`
(styles: professional/natural/simple/engaging), `restructure`, `tone`
(8 tones), `shorten`, `expand`, `summarise` (short/bullets/key_takeaways),
`analyse` (score + assessments + suggestions). Responses are strict
(`result_text`, `explanation`, `suggestions`, optional `analysis`,
`provider`, `model`, `is_mock`) and validated before returning; provider
failures map to generic 502/503/504s and user content is never logged.

Provider selection (`app/services/ai.py`):

- **Real AI**: any OpenAI-compatible chat-completions endpoint when
  `AI_API_KEY` (or `OPENAI_API_KEY`) is set. Configure `AI_BASE_URL`,
  `AI_MODEL` (default `gpt-4o-mini`) and `AI_TIMEOUT_SECONDS`. Keys stay
  server-side in environment variables only.
- **Development mock**: with no key and `AI_MOCK_ENABLED=true` outside
  production, a deterministic local mock answers instead — always labelled
  `is_mock=true` in API responses and in the UI. In production without a
  key the endpoints report unconfigured / return 503. **Live-verified
  2026-12-29** against Groq (`https://api.groq.com/openai/v1`,
  `openai/gpt-oss-120b`, JSON mode, ~0.6–1.1s/call) — grammar/improve/tone/
  analyse/summarise all returned genuine, well-formed results with
  `is_mock=false`. The HTTP/JSON path is additionally unit-tested against
  a mocked transport (`tests/test_ai.py`).

## Phase status

Phases 1–3 are complete and approved; Phase 4 (AI Writing Assistant) is
complete and approved. Documents/workspace (Phase 5) and remaining
phases follow sequentially.
