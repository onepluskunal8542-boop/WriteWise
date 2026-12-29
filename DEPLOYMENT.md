# Deploying WriteWise in production

WriteWise is three deployable pieces:

| Piece    | Where it runs                          | Config in this repo |
|----------|----------------------------------------|---------------------|
| Frontend | Vercel (static build)                  | `frontend/vercel.json` (SPA rewrites) |
| Backend  | Render (Python web service)            | `render.yaml` (Render Blueprint) |
| Database | Managed PostgreSQL (any provider)      | connection via `DATABASE_URL` |

> **Status:** this guide *prepares* deployment. Nothing is live until you
> complete the provisioning steps below with your own Vercel / Render /
> database accounts. No secrets belong in this repository — every credential
> is supplied through the host's environment-variable settings.

## 1. Database (managed PostgreSQL)

1. Create a PostgreSQL database with any managed provider (e.g. Neon,
   Supabase, Render PostgreSQL, RDS). PostgreSQL 14+ works; the project was
   developed against PostgreSQL 17.
2. Copy its connection string. The backend connects with **asyncpg**, so the
   URL must use the SQLAlchemy async driver prefix:

   ```
   postgresql+asyncpg://<user>:<password>@<host>:5432/<db>
   ```

3. Apply migrations. On Render they run **automatically at service start** (the Blueprint's `startCommand` in `render.yaml` runs `alembic upgrade head` first). Manually — e.g. from your machine before the first deploy, or on any other host — that is:

   ```bash
   cd backend
   pip install -r requirements.txt
   DATABASE_URL="postgresql+asyncpg://…" alembic upgrade head
   ```

   Current Alembic head: `b218fea343ee`. Re-run `alembic upgrade head` on
   every schema change, after backing up. Never edit migration history that
   has already been applied anywhere.

## 2. Backend on Render

The [`render.yaml`](render.yaml) Blueprint at the repo root defines the
service. Either import it (Render → *New → Blueprint*) or create the service
manually with the same settings:

- **Root directory:** `backend`
- **Build command:** `pip install -r requirements.txt`
- **Start command:** `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
- **Health check path:** `/api/v1/health` (returns `{"status":"ok", …}`)

Environment variables (Render dashboard; secrets marked 🔒 are *not* in the repo):

| Variable | Production value |
|---|---|
| `ENVIRONMENT` | `production` |
| `DEBUG` | `false` |
| `SECRET_KEY` 🔒 | long random string — Render can generate one (`generateValue` in the Blueprint) |
| `DATABASE_URL` 🔒 | managed PostgreSQL string from step 1 |
| `BACKEND_CORS_ORIGINS` | `["https://<your-frontend-domain>"]` |
| `COOKIE_SECURE` | `true` (HTTPS is required) |
| `COOKIE_SAMESITE` | `none` when frontend and API are on different sites (Vercel + Render default); `lax` only if both share one site |
| `AI_API_KEY` 🔒 | Groq API key (server-side only — never expose in frontend code) |
| `AI_BASE_URL` | `https://api.groq.com/openai/v1` |
| `AI_MODEL` | `openai/gpt-oss-120b` |
| `EMAIL_BACKEND` | `smtp` for real password-reset emails (`console` only logs links — development) |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_USERNAME` / `SMTP_PASSWORD` 🔒 / `SMTP_FROM_EMAIL` / `SMTP_USE_TLS` | your mail provider |

Notes:

- In production the API never returns development password-reset tokens and
  never serves the mock AI provider: a missing `AI_API_KEY` fails AI calls
  loudly instead of faking results.
- The API also accepts an `X-WW-Access-Token` header (a valid user access
  token) as an alternative to cookies — used by preview environments. It is
  not a backdoor: it still requires a real authenticated token.
- Rate limits and login lockout are in-memory per process; run a single
  instance (or accept per-instance limits) until limits move to Redis.

## 3. Frontend on Vercel

- **Root directory:** `frontend`
- **Build command:** `npm run build` · **Output:** `dist`
  (`frontend/vercel.json` adds the SPA rewrite so client-side routes like
  `/app/documents/:id` resolve correctly on refresh.)
- **API routing (same-origin proxy):** production deliberately leaves
  `VITE_API_BASE_URL` **unset** — the bundle only calls relative `/api/v1`.
  `frontend/vercel.json` rewrites `/api/v1/*` same-origin to
  `https://writewise-api.onrender.com/api/v1/*` *before* the SPA catch-all,
  so auth cookies stay first-party. (Baking the absolute Render origin
  into the bundle was tried first; it broke the CSRF cookie on reload and
  dropped sessions — see §4 and `DEPLOYMENT_PROGRESS.md`.)

## 4. CORS & cookies (read this before going live)

Authentication uses rotating refresh tokens in an `HttpOnly` cookie plus a
CSRF token header. Cross-site deployments (Vercel domain ≠ Render domain)
require:

- `BACKEND_CORS_ORIGINS` listing the exact frontend origin, **and**
- `COOKIE_SECURE=true` with `COOKIE_SAMESITE=none`

…otherwise browsers will silently drop the refresh cookie and sessions will
not persist. If you put both frontend and API behind one domain (custom
domain + reverse proxy), `COOKIE_SAMESITE=lax` works and is preferable.

## 5. Seed data warning ⚠️

`backend/app/seed.py` creates demo users
(`admin@writewise.example` / `employee@writewise.example`) with a **publicly
documented development password**. It exists for local evaluation only:

- **Do not run the seed script against a production database.**
- If a development database is ever promoted or reused, change those
  passwords immediately or delete the accounts, and create real admin users
  through registration instead.

## 6. Post-deploy verification checklist

Verified against production on 2026-12-29 (real-browser run, see
`DEPLOYMENT_PROGRESS.md`):

- [x] `GET https://writewise-api.onrender.com/api/v1/health` → `{"status": "ok", …}` (also via the Vercel same-origin proxy)
- [x] `alembic current` shows `b218fea343ee` (head) on the Neon production DB
- [x] Frontend loads; register a fresh account lands on `/app`; log in and out works
- [x] Refresh the page while signed in — session survives (same-origin cookie proxy)
- [x] Create a document in the editor (autosave verified in local E2E; editor opens and persists in production)
- [x] AI Writing Studio returns a real result — live Groq via the backend (`is_mock=false`)
- [ ] Forgot-password email via SMTP — **not configured yet**: production currently uses `EMAIL_BACKEND=console` (reset links are logged, not delivered). Set `EMAIL_BACKEND=smtp` + `SMTP_*` to enable delivery.
- [x] Employee account navigation/RBAC in production browser test (Admin-only pages were verified locally; not browser-tested in production)

## Local production-like check

```bash
# Backend (needs PostgreSQL + a filled backend/.env — see backend/.env.example)
cd backend && alembic upgrade head && uvicorn app.main:app --port 8000

# Frontend production build
cd frontend && npm run build && npm run preview   # http://localhost:4173
```
