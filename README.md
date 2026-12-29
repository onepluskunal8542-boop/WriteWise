# WriteWise

> **Write Better. Communicate Smarter.**

AI-powered, multi-tenant, B2B SaaS organisational writing & communication platform.

WriteWise lets multiple organisations share one central platform while keeping their
data, employees, departments, writing standards, templates, subscriptions and
configuration fully isolated.

## Features

- **AI Writing Studio** (`/app/write`) — grammar fix, improve, rewrite styles,
  restructuring, 8 tones, shorten, expand, summarise and a scored writing
  analysis; selection-aware, with editable results, explanation and
  copy/replace/undo/regenerate.
- **Documents** (`/app/documents`) — TipTap rich-text editor with debounced
  autosave and version-conflict protection, search/filters/sorting,
  grid/list views, archive/duplicate/rename/delete. "Improve with AI" hands a
  document to the Studio and applies results only on explicit confirmation.
- **Templates** (`/app/templates`) — 18 built-in system templates in 6
  categories with read-only previews, plus personal templates
  (create/edit/delete). *Use Template* always creates a new document.
- **Analytics** (`/app/analytics`) — genuine persisted counts only: documents,
  words written, average length, activity over the last 14 days, breakdown by
  type; Admins additionally see organisation-wide totals and a per-member
  table. AI generations are not stored, so they are never counted.
- **Organisation settings** (`/settings`) — workspace profile plus default
  tone, language and document type applied across the product; editable by
  Admins, read-only for Employees. The stored plan is shown honestly as a
  free preview — **billing is not enabled yet**.
- **Admin user management** (`/admin/users`) — search, role/status changes
  with self-protection and confirmation dialogs, enforced server-side.

### Screenshots

| Landing | Dashboard |
|---|---|
| ![Landing page](stage8-shots/landing-desktop.png) | ![Dashboard](stage8-shots/dashboard-desktop.png) |
| **AI Writing Studio** | **Analytics** |
| ![AI Writing Studio](stage8-shots/studio-desktop.png) | ![Analytics](stage8-shots/analytics-desktop.png) |

More captures (Templates, Settings, Design System, tablet/mobile views) live
in `stage2-shots/` … `stage8-shots/`.

> The interface follows a Premium Editorial design system: Paper / Ink /
> Forest / Stone / Sage palette, Fraunces headings, Inter UI text and
> Newsreader document content. See the live showcase at `/design-system`
> when running the app.

## Repository layout

```
writewise/
├── backend/                 # Python + FastAPI API service
│   ├── app/
│   │   ├── core/            # config, database, security, logging
│   │   ├── models/          # SQLAlchemy models (multi-tenant foundation)
│   │   ├── schemas/         # Pydantic schemas
│   │   ├── api/             # routers (routes)
│   │   ├── middleware/      # request/tenant middleware
│   │   └── services/        # business logic (grows in later phases)
│   ├── alembic/             # database migrations
│   └── tests/
├── frontend/                # React + TypeScript + Tailwind SPA
│   └── src/
│       ├── components/ui/   # design-system component library
│       ├── components/layout/ # app shell (sidebar, topbar)
│       ├── lib/             # utilities
│       └── pages/           # route pages (public, auth, app, admin)
└── docs/                    # architecture & implementation record
```

## Tech stack

| Layer      | Technology |
|------------|------------|
| Frontend   | React 18 + TypeScript + Vite + Tailwind CSS + Recharts |
| Backend    | Python + FastAPI (async) |
| Database   | PostgreSQL (async SQLAlchemy 2.0) |
| AI         | Groq (`openai/gpt-oss-120b`) via an OpenAI-compatible backend service — server-side key only, see `backend/.env.example` |
| Payments   | Not enabled — `/pricing` is presentation-only, with an honest "no billing yet" notice |

## Development

See `backend/README.md` and `frontend/README.md` for setup instructions.

```bash
# Backend
cd backend && python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --reload --port 8000

# Frontend
cd frontend && npm install
npm run dev   # http://localhost:5173
```

## Authentication (Phase 2)

Production-minded auth is live under `/api/v1/auth` (register, login, logout,
refresh, me, forgot/reset password). Design: 15-minute JWT access tokens held
in browser memory and bound to a server-side session; rotating opaque refresh
tokens stored as SHA-256 hashes in an HttpOnly cookie with reuse detection;
double-submit CSRF on cookie-authenticated calls; login lockout + rate limits;
single-use hashed reset tokens delivered via a console (dev) or SMTP email
service. Frontend pages: `/login`, `/register`, `/forgot-password`,
`/reset-password` — see `backend/README.md` for endpoints, env vars,
migrations and test commands.

## Dashboard & Basic User Roles (Phase 3)

Signed-in users land on a personalised dashboard at `/app` (welcome, stats,
recent activity, quick actions) inside the shared app shell, with basic
settings at `/settings`. Two practical MVP roles map onto the stored enum —
**Admin** (`SUPER_ADMIN`/`ORG_ADMIN`) and **Employee** (`MANAGER`/`EMPLOYEE`) —
enforced on the backend: Admins get a user-management page at `/admin/users`
(real DB list, search, role/status changes with self/last-admin/Super-Admin
guards). Dashboard metrics are computed live from the database (see Analytics
below). Seed demo logins (local only):

- `admin@writewise.example` / `DemoPass1` — Admin
- `employee@writewise.example` / `DemoPass1` — Employee

(run `python -m app.seed` in `backend/` against a development database).

> ⚠️ **Production warning:** the seeded demo accounts above are for local
> development only. Change their passwords (and preferably remove the seed
> users) before any production deployment — see `DEPLOYMENT.md`.

## Analytics & Pricing (integration pass)

- **Analytics** (`/app/analytics`) uses only genuine persisted data —
  document/template counts, words written, breakdown by type, and a
  14-day activity series (`GET /api/v1/dashboard/analytics`). The
  dashboard's earlier demo placeholder statistics were replaced by these
  real aggregates.
- **Organisation preferences are wired in**: the default tone is
  highlighted in the AI Studio tone picker, the default language is sent
  with AI requests, and new documents start with the default document
  type (users without an organisation fall back to sensible defaults).
- **Pricing** (`/pricing`) is a presentation page only: clear planned
  pricing with a "no billing yet" notice — no checkout, no charges, no
  fake subscription states.

**Phase 7 completion** (built on the integration pass above, preserved
unchanged): admins additionally see organisation-wide analytics on the
Analytics page — `GET /api/v1/dashboard/analytics/organization` returns
org totals (users, documents, words, archived) and a per-member breakdown
for their organisation only (employees receive `403`). The organisation's
stored `plan` is now shown read-only in Settings as a free preview
("Billing is not enabled yet — nothing is charged"), still with no real
payments or subscription states.

## Organisation Settings (Phase 6)

- **Organisation profile** in Settings (`/settings`): organisation name,
  description, and website URL, persisted on the `organizations` table.
- **Workspace preferences**: default writing tone, default language, and
  default document type (stored in the organisation's `settings` JSON).
- **Role-based access, enforced by the backend**: Admins (SUPER_ADMIN /
  ORG_ADMIN) can view and update; Employees (MANAGER / EMPLOYEE) view the
  settings relevant to them read-only. The organisation is always resolved
  from the signed-in user's own account, so cross-organisation access is
  impossible by construction.

Backend: `GET`/`PATCH /api/v1/organization`, migration `b218fea343ee`.
Seeded demo accounts belong to the default "WriteWise Workspace"
organisation. See `docs/IMPLEMENTATION_RECORD.md` for the Phase 6
verification account.

## Documents & Templates (Phase 5)

- **My Documents** (`/app/documents`): create, search, type/archive filters,
  sorts, grid/list views, pagination, rename, duplicate, copy content,
  archive/unarchive, delete (with confirmation).
- **Rich-text editor** (`/app/documents/:id`): TipTap editor with formatting
  toolbar, debounced autosave to the backend (Saving/Saved/Failed states,
  retry, unsaved-leave warning, 409 conflict protection via optimistic
  versioning), word/character counts, last-saved time.
- **AI handoff**: "Improve with AI" from a document opens the AI Writing
  Studio with the document loaded; results apply only on an explicit
  **Apply to document** action and persist through the document API.
- **Templates** (`/app/templates`): 18 built-in system templates across 6
  categories (featured, preview, Use Template always creates a new
  document) plus personal templates (create/edit/delete, owner-only).

Backend: `documents` / `templates` tables (TipTap JSONB + server-derived
plain text/preview/word count), owner-scoped CRUD + duplicate/use endpoints
under `/api/v1`, migration `05f1536b51dc`. See
`docs/IMPLEMENTATION_RECORD.md` for the Phase 5 verification account.

## AI Writing Studio (Phase 4)

The AI Writing Assistant lives at `/app/write`: a distraction-free writing
workspace with live word counts, selection-aware AI actions (improve,
grammar, rewrite styles, sentence restructuring, 8 tones, shorten, expand,
summarise, and a scored writing analysis), editable results, and
copy/replace/undo/regenerate — all behind authentication at
`POST /api/v1/ai/assist`. Real AI runs through any OpenAI-compatible
provider configured server-side (`AI_API_KEY`/`AI_BASE_URL`/`AI_MODEL`, see
`backend/.env.example`; live-verified 2026-12-29 via Groq
`openai/gpt-oss-120b`); with no key configured the server serves a clearly
labelled development mock outside production (never in production).

## Environment variables

Backend — annotated template in `backend/.env.example` (**never commit a
filled `.env`**):

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string (`postgresql+asyncpg://…`) |
| `SECRET_KEY` | Long random secret signing auth tokens (≥ 32 chars) |
| `ENVIRONMENT` / `DEBUG` | `production` / `false` outside local development |
| `BACKEND_CORS_ORIGINS` | Allowed browser origins (JSON list) |
| `COOKIE_SECURE` / `COOKIE_SAMESITE` | `true` / `lax` in production (HTTPS) |
| `AI_API_KEY`, `AI_BASE_URL`, `AI_MODEL` | OpenAI-compatible AI provider (Groq in the reference setup) |
| `EMAIL_BACKEND`, `SMTP_*` | `console` (development) or real SMTP for reset emails |

Frontend: `VITE_API_BASE_URL` — leave as `/api/v1` in development (Vite
proxies to the backend); set to the deployed API origin for production
builds (see `frontend/.env.example`).

## Testing

```bash
# Backend test suite (117 tests; needs a reachable PostgreSQL — see backend/README.md)
cd backend && .venv/bin/python -m pytest -q

# Frontend production build
cd frontend && npm run build
```

## Deployment

**Live since 2026-12-29:** frontend https://writewise-rho-lovat.vercel.app ·
API https://writewise-api.onrender.com · Neon PostgreSQL.

See **[DEPLOYMENT.md](DEPLOYMENT.md)** for production deployment — frontend
on Vercel, backend on Render, managed PostgreSQL — including environment
variables, CORS, database migrations and health checks, and
[DEPLOYMENT_PROGRESS.md](DEPLOYMENT_PROGRESS.md) for what was provisioned
and verified.

Prerequisites: Python 3.11+ (developed on 3.13), Node 18+, PostgreSQL 14+.

Backend (production):

```bash
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env      # then set real values (checklist below)
alembic upgrade head      # apply migrations
uvicorn app.main:app --host 0.0.0.0 --port 8000
```

Optional demo data (development only): `python -m app.seed`.

Frontend (production):

```bash
cd frontend
npm install
npm run build             # outputs dist/
npm run preview           # quick local check of the production build
```

Serve `dist/` from any static host. Recommended: put the frontend and API
behind the same origin (reverse-proxy `/api` to the backend) so the default
relative `/api/v1` base works and cookies stay first-party; alternatively set
`VITE_API_BASE_URL` at build time (see `frontend/.env.example`).

Production environment checklist (details in `backend/.env.example`):

- `ENVIRONMENT=production` and `DEBUG=false` — this also disables the
  development-only password-reset token returned by the API locally.
- `SECRET_KEY`: a long random string (generation one-liner in the example file).
- `DATABASE_URL`: production PostgreSQL connection string; run
  `alembic upgrade head` on every deploy and back up the database first.
- `COOKIE_SECURE=true` (HTTPS is required) and `BACKEND_CORS_ORIGINS` set to
  the frontend origin(s).
- `EMAIL_BACKEND=smtp` with real SMTP credentials, so password-reset emails
  actually deliver (the `console` backend only logs links — development only).
- `AI_API_KEY`: an [Groq](https://console.groq.com) key (or another
  OpenAI-compatible provider via `AI_BASE_URL`/`AI_MODEL`). The key is
  server-side only — never put it in frontend code or images.

Hosting minimum: one small always-on Python server/container for the API, a
PostgreSQL instance, and static hosting (or the same machine) for the
frontend build. Nothing here requires paid services to self-host.

## Build phases

1. **Project Setup & Design System** — *complete, approved 2026-12-29*
2. **Authentication & Security** — *complete, approved 2026-12-29*
3. **Dashboard & Basic User Roles** — *complete, approved 2026-12-29*
4. **AI Writing Assistant** — *complete, approved 2026-12-29*
5. Employee Workspace & Document Management — *complete, approved 2026-12-29*
6. Templates & Communication Library — *complete, approved 2026-12-29*
7. Analytics & Pricing — org-wide completion — *complete, approved 2026-12-29* (organisation-wide analytics for admins + plan transparency; builds on the integration pass below)
8. Testing, Polish & Deployment — *complete, approved 2026-12-29* (full regression + security checks + honest-copy polish + deployment docs; the roadmap items below remain future work)
9. Subscription, Billing & Payments (demo plans)
10. Analytics, Notifications & Platform Administration
11. Integration, Testing, Security Review & Deployment

See `docs/IMPLEMENTATION_RECORD.md` for the authoritative phase status.
