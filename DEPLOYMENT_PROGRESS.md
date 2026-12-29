# WriteWise — Production Deployment Record

**Status: LIVE** — deployed and verified end-to-end on **2026-12-29**
(final verified commit `6341820`).

## Live endpoints

| Piece    | Production location |
|----------|---------------------|
| Frontend | https://writewise-rho-lovat.vercel.app (Vercel project `prj_wLfQ7VxNc8OBmJe2O5Y41M2iJNA6`, root directory `frontend/`) |
| Backend  | https://writewise-api.onrender.com (Render service `writewise-api`, `srv-dcpqipcipgvc73bm2cng`, free plan, Singapore) |
| API base | `/api/v1` — same-origin via Vercel rewrite to Render (see "Session fix" below) |
| Health   | `GET /api/v1/health` → `{"status":"ok","service":"writewise-api","version":"0.1.0"}` |
| Database | Neon PostgreSQL 18.7 — project `silent-pond-05781434`, org `org-patient-mountain-70384951`, branch `production`, Alembic head `b218fea343ee`, 8 tables |
| Source   | https://github.com/onepluskunal8542-boop/WriteWise (`main`, normal pushes only — never force-pushed) |

No secrets are recorded here or anywhere in the repo — credentials live
only in host environment variables (names in `DEPLOYMENT.md` §2).

## Phase record

| Phase | Result |
|-------|--------|
| 1 — Audit | Repo audited: only `.env.example` (placeholders) tracked; no credentials in history |
| 2 — Database | Neon project linked; `alembic upgrade head` applied (`b218fea343ee`); password later rotated and re-verified |
| 3 — Backend | Render Blueprint service (`render.yaml`) live on Python 3.13.5; health 200 |
| 4 — Frontend | Vercel project imported from GitHub; production build deployed and promoted |
| 5 — Connect | Same-origin `/api/v1` proxy through Vercel → Render; CORS preflight from the Vercel origin passes |
| 6 — Security | Keys backend-side only; HTTPS everywhere; no demo/seed accounts in production; local Render API key copy removed (see notes) |
| 7 — Test | Real-browser E2E against production: **9/9 core checks pass** (below) |
| 8 — Docs | `README.md` + `DEPLOYMENT.md` updated; this file created |

## Verification evidence (2026-12-29)

**HTTP flow (production API):** register → 201 · login → 200 ·
`GET /dashboard/summary` → 200 · `POST /ai/assist` (improve) → 200 with
`is_mock=false`, provider `openai-compatible` (real Groq
`openai/gpt-oss-120b`). SPA routes `/login /register /pricing /app` → 200.

**Real browser (Chromium, production URLs):** landing renders ·
register via UI lands on `/app` dashboard · **session persists across
reload** · direct navigation to `/app/templates`, `/app/analytics`,
`/settings` stays authenticated · editor opens a new document
(`/app/documents/<id>`) · AI Studio reachable at `/app/write` · logout
returns to `/login` and `/app` then redirects to login · mobile viewport
(390×844) renders without horizontal scroll.
Screenshots: `deploy-shots/*-fixed.png`; rerunnable script:
`deploy-test/browser-e2e.cjs`.

## Notable issues found and fixed during deployment

1. **Render free-plan default is paid.** Omitting `plan` in `render.yaml`
   defaulted to a paid instance type; pinned `plan: free` + `region: singapore`.
2. **Python 3.14 build failure.** Render's new default Python 3.14 could
   not build the pinned `pydantic-core` wheel; pinned `PYTHON_VERSION=3.13.5`.
3. **Sync driver in migrations.** A plain `postgresql://` `DATABASE_URL`
   made Alembic try `psycopg2`; config now normalizes Postgres URLs to
   `postgresql+asyncpg://…?ssl=require` (Neon-friendly).
4. **Split-domain session bug (the big one).** With the API called
   cross-origin (`*.onrender.com`), the CSRF cookie was scoped to the
   Render domain, unreadable by Vercel-hosted JS: refresh failed 403
   after reload and users were logged out on every refresh. **Fix
   (commit `6341820`):** `frontend/vercel.json` rewrites `/api/v1/*`
   same-origin through Vercel to Render, and `VITE_API_BASE_URL` is
   intentionally unset in production so cookies stay first-party.

## Operational notes

- **Free tiers sleep.** Render free web services spin down when idle
  (first request after idle can take ~30–60s while it wakes). Neon also
  autosuspends compute. This is expected on the current plans.
- **SMTP is not configured yet.** Production uses `EMAIL_BACKEND=console`;
  password-reset links are logged server-side, not emailed. Set
  `EMAIL_BACKEND=smtp` + `SMTP_*` on Render when mail delivery is wanted.
- **Billing is not enabled** (by design — `/pricing` is presentation-only).
- **Render API key used during setup:** the key used to provision/diagnose
  the service was removed from local files; revoke it in the Render
  dashboard if it is still active.
- **Test accounts:** a handful of throwaway accounts (random passwords,
  never recorded) were created in production during verification. No demo
  seed accounts exist in production.

## Redeploy

Push to `main` on GitHub (normal push). Render auto-deploys from the
Blueprint (migrations run at start); Vercel auto-builds `frontend/` and
promotes. Wait for the new Vercel deployment to reach **PROMOTED** (READY
alone is not enough — check the production domain serves the new bundle),
then re-run `deploy-test/browser-e2e.cjs`.
