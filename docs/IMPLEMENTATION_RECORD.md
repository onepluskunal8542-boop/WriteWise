# WriteWise — Implementation Record

> Living document tracking architecture decisions and per-phase status. Updated at
> the end of every phase per the master specification (Phase Completion Rule).

## Conventions

- **Monorepo**: `backend/` (FastAPI) + `frontend/` (React SPA). They communicate over
  a versioned JSON API (`/api/v1`).
- **Multi-tenancy**: every tenant-scoped table carries an `organization_id`
  (see `OrganizationScopedMixin` in `backend/app/models/base.py`). Row isolation is
  enforced at the repository/service layer (wired in Phase 3+).
- **Roles**: `SUPER_ADMIN`, `ORG_ADMIN`, `MANAGER`, `EMPLOYEE` (enum in
  `backend/app/models/user.py`). Permission checks are server-side.
- **Secrets**: never exposed to the frontend. AI keys live only in backend env.
- **Design system**: single source of truth in `frontend/tailwind.config.js` + the
  `components/ui` library. Every module must reuse it.

## Scope revision — portfolio MVP (2026-12-29, after Phase 2 approval)

WriteWise is being built as an **internship/portfolio project, not a commercial
enterprise SaaS product**. Revised priorities from this point on:

- Functional features + impressive UX over enterprise infrastructure.
- Keep existing architecture/design system; avoid overengineering and
  redundant abstractions; implement only what a convincing working MVP needs.
- Realistic **demo data** is welcome where appropriate (clearly labelled).
- **No real payment processing, no complex subscription management, no
  enterprise-grade multi-tenancy** (e.g. no org switcher, SSO, per-tenant
  provisioning). One organisation per user is enough for the MVP demo.
- **AI Writing Assistant (Phase 5) is the priority feature.**
- Phases still run sequentially, one at a time, with approval gates.

Consequences for later phases: the billing phase becomes a demo-plans page (no
Razorpay charges), admin/analytics are lightweight demo views, and the final
phase focuses on local/demo runnability and a security/quality pass rather
than production deployment. A simplified organisation-onboarding Phase 3 was
briefly drafted here, then **superseded by the user on 2026-12-29** with an
explicit "Dashboard & Basic User Roles" Phase 3 prompt (organisation
onboarding explicitly out of scope). Phase numbering below was re-based
accordingly: Phase 4 = AI Writing Assistant.

## Phase status

| Phase | Title | Status |
|-------|-------|--------|
| 1 | Project Setup & Design System | **COMPLETE — APPROVED 2026-12-29** |
| 2 | Authentication & Security | **COMPLETE — APPROVED 2026-12-29** |
| 3 | Dashboard & Basic User Roles | **COMPLETE — APPROVED 2026-12-29** |
| 4 | AI Writing Assistant | **COMPLETE — APPROVED 2026-12-29** |
| 5 | Employee Workspace & Documents | **COMPLETE — APPROVED 2026-12-29** |
| 6 | Templates & Communication Library | **COMPLETE — APPROVED 2026-12-29** |
| 7 | Analytics & Pricing — org-wide completion | **COMPLETE — APPROVED 2026-12-29** |
| 8 | Testing, Polish & Deployment | **COMPLETE — APPROVED 2026-12-29** |
| 9 | Subscription, Billing & Payments (demo plans) | TODO |
| 10 | Analytics, Notifications & Platform Admin | TODO |
| 11 | Integration, Testing, Security & Deployment | TODO |

## Decisions log

- **Tailwind v3 (not v4)** for the design system — stable, JS-config based, well
  understood, avoids the v4 CSS-first migration churn during a 12-phase build.
- **SQLAlchemy 2.0 async** with `asyncpg` for Postgres; `aiosqlite` used by tests
  so the model layer is validated without a live Postgres server.
- **bcrypt pinned to 4.0.1** — `passlib 1.7.4` is incompatible with `bcrypt >= 4.1`.
- **Icons hand-rolled as inline SVG** (`components/ui/icons.tsx`) to avoid an extra
  dependency and keep the bundle lean in Phase 1.
- **Recharts** installed and demonstrated in the design-system gallery so the chart
  foundation is proven early.
- **Vite 6** (upgraded from 5.4 during Phase 1 verification) — full
  `server.allowedHosts` support for the live-preview host.
- **tsc emit shadowing (root-caused)**: `tsc -b` initially emitted a compiled
  `vite.config.js` beside `vite.config.ts`; Vite searches `.js` first, so dev
  runs silently used the stale config (symptom: `allowedHosts` ignored, HTTP 403
  on the preview host). Fixed permanently by pointing `tsconfig.node.json`
  `outDir` into `node_modules/.tmp` and gitignoring the artifacts. Lesson:
  exactly one `vite.config.*` may exist in `frontend/`.
- **`greenlet` pinned** in backend requirements — SQLAlchemy async requires it
  and it is not pulled in by a plain `SQLAlchemy` install.
- **Typography (corrected to the approved spec, pre-approval review)**: Plus Jakarta
  Sans (500–800) for headings, navigation headings and section titles via the
  `font-display` token; Inter (400–700) for body text, forms, tables, editor
  content and supporting text via `font-sans`. This supersedes the earlier Fraunces
  serif. All 18 `font-display` usages (Logo, CardTitle, Modal, StatCard, shell h1,
  landing/design-system headings) picked up the correction from the single token —
  no component markup changed.
- **PostgreSQL verified live in the sandbox**: the sandbox ships only PG client
  tools, so the official `postgresql-17` 17.12 server package was downloaded and
  extracted userspace (`/tmp/pgx`), a throwaway cluster initialised on
  `127.0.0.1:5433`, and verification run against it. Sandbox-only method — no test
  harness (`pgserver` etc.) is in `requirements.txt`; the app needs only a correct
  `DATABASE_URL`.

## Phase 1 verification (2026-12-29)

- Backend: `pytest -q` → **4 passed** (root meta, `/api/v1/health`,
  `/api/v1/health/db` graceful degradation, ORM persist round-trip on SQLite).
- Frontend: `npm run build` (tsc + Vite) → **PASS** (one bundle-size warning;
  Recharts chunk — code-splitting deferred to Phase 12 optimisation).
- Runtime: both servers started; `GET /`, `/api/v1/health`,
  `/api/v1/health/db` verified direct and through the Vite proxy. DB endpoint
  honestly reports `unreachable` (no Postgres server in sandbox) instead of
  faking success — live Postgres + first Alembic migration required before
  Phase 3 data work.
- Responsive: built CSS contains 640/768/1024/1280px breakpoints; sidebar
  collapses to a drawer below `lg`. No headless browser available in sandbox
  for screenshots — visual check is via the live preview.

## Phase 1 pre-approval review (2026-12-29)

Requested before Phase 2 approval. No Phase 2+ functionality was implemented.

- **Typography**: aligned to the approved spec (see Decisions). Zero Fraunces
  references remain in code; the built CSS contains Plus Jakarta Sans and the
  served `index.html` loads Plus Jakarta Sans 500–800 + Inter 400–700.
- **Colour-token audit**: every hard-coded hex in `frontend/src` equals a design
  token — Logo SVG fills (navy-900/800, peach-300/500), scrollbar (navy-100/200),
  peach gradient (peach-400/500/600), Recharts series (lavender-100, peach-300/500);
  chart axis ticks corrected from slate grey to token navy-400 (`#6780C2`).
  Semantic green/amber/red and grey secondary text intentionally use Tailwind
  palettes. Components otherwise use token classes throughout (navy/peach/cream/
  lavender/blue).
- **Responsive audit**: `AppShell` sidebar is `hidden lg:block` with a slide-over
  drawer below `lg` and the topbar search hidden below `md`; landing hero and
  feature/role grids collapse 4→2→1 columns; design-system grids likewise. Built
  CSS verified to contain 640/768/1024/1280px breakpoints.
- **PostgreSQL (live, PG 17.12)**: initial migration autogenerated and applied
  (`organizations`, `users`; uuid PKs, `json` settings, native `userrole` ENUM,
  `timestamptz` `now()` defaults, unique slug/email indexes, FK `ON DELETE SET
  NULL`). ORM round-trip inserted an organisation with a settings dict and a user
  with the `ORG_ADMIN` enum and read both back. `pytest` 4 passed with
  `DATABASE_URL` pointing at PG; `/api/v1/health/db` returns `ok` direct and via
  the Vite proxy. Full `upgrade head → downgrade base → upgrade head` cycle proven.
  Two defects found and fixed during this live cycle: (1) the autogenerated
  downgrade left an orphan `userrole` ENUM type that broke re-upgrade — the
  migration now drops the type explicitly; (2) `Organization.settings` was mapped
  to `Text` while typed as `dict` — remapped to SQLAlchemy `JSON` (PG `json`),
  with the enum type explicitly named `userrole` for stable migrations.
- **Still requires a real environment**: only production provisioning —
  a reachable PostgreSQL host/port/credentials (and SSL per deployment policy)
  supplied via `DATABASE_URL`. Code, async configuration and migrations are ready
  and verified; nothing else outstanding for Phase 1.

## Phase 2 verification (2026-12-29)

Extends the Phase 1 security primitives — no second/parallel auth system.

- **Token architecture**: access JWTs (15 min, `type=access`, bound to a
  server-side session via the `sid` claim; `api/deps.get_current_user` verifies
  the session is active so revocation is immediate). Opaque refresh tokens are
  stored only as SHA-256 hashes (`refresh_tokens`), sent in an HttpOnly cookie
  (`ww_refresh_token`, path `/api/v1/auth`), rotate on every use with a
  `replaced_by_id` chain; replaying a rotated token revokes the whole session
  family. Absolute session cap 30 days (`SESSION_ABSOLUTE_EXPIRE_DAYS`),
  per-token 7 days; "remember me" makes the cookie persistent, otherwise it is
  a browser-session cookie. Access tokens live in browser memory only.
- **CSRF**: double-submit — JS-readable `ww_csrf_token` cookie (path `/`)
  echoed as `X-CSRF-Token`; enforced on cookie-authenticated refresh/logout.
  Bearer-authenticated requests are exempt (explicit credential, not ambient).
- **Abuse controls**: generic login errors with dummy-bcrypt timing
  equalisation; DB lockout (5 failures → 15 min, counters on `users`); per-IP
  sliding-window rate limits on register/login/forgot/reset/refresh
  (per-process in-memory store — Redis swap noted in Open risks).
- **Passwords**: bcrypt via the existing passlib setup; policy ≥8 chars,
  letter + digit, ≤72 bytes (bcrypt limit), enforced in Pydantic schemas and
  mirrored in `frontend/src/lib/validation.ts`. Hashes never appear in API
  responses (`UserProfile` schema). Registration creates an individual
  EMPLOYEE account (`organization_id` NULL) and auto-logs in — organisation
  assignment is Phase 3.
- **Password reset**: `token_urlsafe(32)`, SHA-256 hash stored, 60-minute
  expiry (configurable), single-use; new requests burn previous unused tokens;
  successful reset revokes all user sessions. Delivery via `EmailService`
  abstraction: console backend (development only, hard-refused in production)
  or SMTP via stdlib `smtplib` + `SMTP_*` env vars (no credentials in repo;
  unconfigured SMTP fails closed and never claims success). The development-only
  `dev_reset_token` response field is gated to
  `ENVIRONMENT=development AND DEBUG AND EMAIL_BACKEND=console` and is tested
  absent in production/debug-off configurations.
- **Database/migration**: `facc1225a682` adds `auth_sessions`,
  `refresh_tokens`, `password_reset_tokens` and user lockout columns
  (`failed_login_attempts` carries `server_default '0'` so the migration is
  safe on populated databases). Verified LIVE on PostgreSQL 17.12:
  autogenerate → upgrade (separate verify DB) → downgrade base → upgrade;
  development DB upgraded additively without touching existing rows.
- **Tests**: `pytest` **31 passed** (27 auth tests incl. parametrised weak
  passwords, lockout, CSRF 403, inactive account, expired JWT, hash-leak
  assertions; run both with the SQLite test override and with
  `DATABASE_URL` pointing at live PG). Live end-to-end journey against the
  running API + PostgreSQL also passed: register → `/me` → refresh rotation →
  replay revokes family → login → forgot (dev token) → reset → pre-reset
  refresh 401 → login with new password → logout → refresh/`/me` 401
  (test user removed from the dev DB afterwards).
- **Frontend**: `npm run build` PASS (strict TS + Vite). Runtime-verified via
  the dev server (all routes 200; transformed modules contain the new pages).
  NOT TESTED: in-browser interaction and component tests — no headless browser
  or frontend test runner exists in this sandbox/stack yet (Phase 12 adds
  vitest/Playwright). Responsive verified at class/CSS level (640/768/1024/1280
  breakpoints in built CSS; `AuthLayout` stacks; shell drawer).
- **Phase boundary**: no dashboards, no role-based navigation/permissions and
  no organisation onboarding implemented. `get_current_user` is ready for
  Phase 4 authorisation work.

## Phase 3 verification (2026-12-29) — Dashboard & Basic User Roles

Delivered per the user's Phase 3 prompt. Builds on Phase 2 auth; no parallel
systems, no organisation onboarding/multi-tenancy.

- **Practical roles (no schema change)**: the stored four-role enum is
  untouched (no migration). Mapping helpers in `app/models/user.py`:
  `SUPER_ADMIN`/`ORG_ADMIN` → Admin, `MANAGER`/`EMPLOYEE` → Employee
  (`practical_role()`, `is_admin_role()`). Registration still creates EMPLOYEE.
- **New backend endpoints** (all authenticated; admin routes additionally
  behind `get_admin_user` → 403 for non-admins):
  `GET /api/v1/dashboard/summary` (identity + `practical_role`/`is_admin` +
  stats + recent activity); `PATCH /api/v1/auth/me` (display-name update,
  returns `UserProfile`); `GET /api/v1/admin/users?search=` (real DB list,
  case-insensitive name/email search, no password material);
  `PATCH /api/v1/admin/users/{id}/role` (`admin`→`ORG_ADMIN`,
  `employee`→`EMPLOYEE`); `PATCH /api/v1/admin/users/{id}/status`
  (activate/deactivate; deactivation blocks login via Phase 2 checks).
- **Admin safety guards** (400): cannot change own role, cannot deactivate
  own account, cannot modify SUPER_ADMIN accounts, cannot demote/deactivate
  the last remaining admin. Unknown user → 404. Invalid payload → 422.
- **Demo data, honestly labelled**: dashboard stats (24 documents, 18
  improved, 9,120 words, 84/100) and 4 recent-activity items are placeholders
  until the documents/AI phases; the API flags them `is_demo=true` and the UI
  shows "Demo data" labels. All identity/user data is real DB data.
- **Seed**: `python -m app.seed` (development only, production refused,
  idempotent) creates `admin@writewise.example` (ORG_ADMIN) and
  `employee@writewise.example` (EMPLOYEE), shared demo password `DemoPass1`.
  Seeded into the dev PostgreSQL and verified by login.
- **Frontend**: `/app` dashboard (personalised welcome, stat cards, recent
  activity, quick actions; later-phase modules are inert "Soon"-labelled
  entries, never fake pages/routes), `/settings` (display-name editing wired
  to `PATCH /auth/me`, account info, logout), `/admin/users` (searchable real
  user table with role/status actions and self-protection tooltips). Shared
  `AppShell` nav via `getAppNavItems(isAdmin)`; Users item only for Admins
  (backend still enforces). Phase 2 `AppHome` page removed (superseded by the
  dashboard at the same `/app` route). Unused Phase 1 topbar search input
  removed from `AppShell` (dead control).
- **Tests**: `pytest` **45 passed** (14 new Phase 3 tests: employee/admin/
  manager dashboard identities, 401 unauthenticated, admin list from real
  records, employee 403 ×3, search, role persistence + gate effect, self-
  change 400, Super Admin protection, status toggle blocks/restores login,
  404, profile persistence + validation; Phase 1/2 suites unaffected).
  Frontend `npm run build` PASS (strict TS; pre-existing chunk-size warning).
- **Live verification (PostgreSQL 17.12, dev DB)**: seeded accounts login;
  employee dashboard identity/flags correct; employee 403 on all admin APIs;
  rename persisted and visible in admin list; search narrows to 1; promote →
  passes admin gate → demote (persisted in DB); self-demotion/self-deactivate
  400; register regression OK; logout revokes the session (401 afterwards
  when the refresh cookie is presented, per Phase 2 design). Vite serves
  `/`, `/app`, `/settings`, `/admin/users`, `/login` (all 200). E2E test user
  deleted afterwards; dev DB holds exactly the two seeded demo accounts.
- **NOT TESTED**: in-browser interaction (no headless browser in sandbox);
  responsive behaviour verified at class/CSS level only.
- **Phase boundary**: no AI functionality, documents, templates, analytics,
  billing, invitations, departments or organisation onboarding. Stopped after
  Phase 3 pending approval.
- **Approval (2026-12-29)**: user approved Phase 3 as meeting the revised
  internship-ready MVP requirements. Phase 4 (AI Writing Assistant) authorised
  only upon receipt of a separate implementation prompt — not started.

## Phase 4 verification (2026-12-29) — AI Writing Assistant

Delivered per the user's Phase 4 prompt. Initially verified with the
labelled development mock (no credentials in the sandbox at build time);
**live-verified the same day (2026-12-29) after the user supplied Groq
credentials** — real requests against `openai/gpt-oss-120b` succeeded
(grammar/improve/tone/analyse/summarise, `is_mock=false`, ~0.6–1.1s/call).
The key lives only in the server runtime environment, never in the repo.

- **Endpoints**: `POST /api/v1/ai/assist` (authenticated, per-user rate
  limit `AI_RATE_LIMIT_PER_MINUTE`=20, input ≤ `AI_MAX_INPUT_CHARS`=8000,
  strict operation/tone/style validation) and `GET /api/v1/ai/status`
  (provider mode without exposing credentials; `configured:false` instead
  of an error when unconfigured). Response: `operation`, `tone`, `style`,
  `original_text`, `result_text`, `explanation`, `suggestions`, optional
  `analysis`, `provider`, `model`, `is_mock`.
- **Operations** (dedicated server-side prompt template each —
  `services/ai_prompts.py`): grammar, improve, rewrite (professional /
  natural / simple / engaging), restructure, tone (8 tones: formal,
  professional, friendly, concise, persuasive, confident, academic,
  conversational), shorten, expand, summarise (short / bullets /
  key_takeaways), analyse (0–100 score + grammar/clarity/readability/
  tone-consistency/repetition assessments + suggestions, with the
  "AI-generated assessment, not an academic grade" disclaimer in the UI).
  Shared guardrails: preserve meaning/names/dates/numbers, never invent
  facts, user text wrapped in `<writing>` tags treated as data not
  instructions, JSON-only structured output validated by
  `AiModelOutput` (invalid structure → generic 502).
- **Provider**: `OpenAICompatibleProvider` (httpx, any OpenAI-compatible
  `/chat/completions` endpoint; `response_format=json_object`; code-fence
  tolerant parsing; timeout → 504, HTTP/provider errors → generic 502 with
  bodies/keys never logged or returned). Key from `AI_API_KEY` or the
  pre-existing `OPENAI_API_KEY`; `AI_BASE_URL`, `AI_MODEL`
  (default `gpt-4o-mini`), `AI_TIMEOUT_SECONDS` configurable.
- **Mock mode**: deterministic local `MockProvider` (rule-based fixes,
  tone substitutions, sentence-based shortening/summaries, text-derived
  analysis scoring). Selected only when no key is configured AND
  `AI_MOCK_ENABLED=true` AND `ENVIRONMENT != production`; in production
  without a key the endpoint returns 503. Every response carries
  `is_mock=true`, `provider="mock"`, and the UI shows a demo-mode banner
  plus per-result "Mock response" badges — never passed off as real AI.
- **Frontend** (`/app/write`, `pages/AiStudio.tsx`): writing-workspace UI
  (not a chatbot) — editor with live word/character counters, selection
  support (actions apply to the selected passage), 8-action toolbar with
  style/tone chip groups, editable result panel with Original/Improved
  tabs, explanation + suggestions, analysis score card, copy (with
  feedback), replace-original (selection-aware) with undo, regenerate,
  two-step clear, polished loading state (editor stays editable),
  error card with retry, 75s client timeout. Dashboard *Start Writing* and
  *Open AI Studio* quick action now link here; sidebar "AI Writing" is a
  live route. Mock-mode banner driven by `/ai/status`.
- **Tests**: `pytest` **77 passed** (32 new AI tests: 401s, all operations
  via MockProvider, tone/rewrite/summary variants, validation 422s incl.
  size limit, timeout→504, provider error→502 without secret leakage,
  invalid JSON→502, analyse-without-analysis→502, status credential
  protection, production mock refusal, OpenAI-compatible provider unit
  tests over `httpx.MockTransport` incl. fence stripping and safe HTTP
  errors). Frontend `npm run build` PASS.
- **Live verification (PostgreSQL, mock mode)**: seeded employee login;
  `/ai/status` mock-labelled; unauthenticated 401s; grammar/improve/
  rewrite×2/restructure/shorten/expand/summarise/analyse + all 8 tones
  returned valid shapes; invalid op/blank/missing tone/oversize → 422;
  dashboard + `/auth/me` regressions OK; `/app/write` route 200.
- **Real AI verification (2026-12-29, Groq `openai/gpt-oss-120b` via
  `AI_BASE_URL=https://api.groq.com/openai/v1`, `AI_MOCK_ENABLED=false`)**:
  `/ai/status` reports `openai-compatible`, `is_mock=false`; grammar fixed
  "teh/recieved/the the" → "The team received the report yesterday, and it
  was great." with a correct explanation; improve de-hedged a rambling
  sentence into professional prose; formal tone removed contractions/slang
  while preserving meaning; analyse scored deliberately messy text 30/100
  citing its actual errors; summarise produced faithful bullets preserving
  figures (12%, Rotterdam, 200 staff). JSON mode worked first try — no
  provider fallback needed. The §11 checklist item "Real AI request
  verified" is therefore satisfied.
- **Approval & key rotation (2026-12-29)**: user approved Phase 4. The Groq
  key used for the live verification had been exposed in chat/screenshots,
  so at the user's direction it was **removed from the server runtime
  environment and the API restarted without it**; verified fail-closed
  (`/ai/status` → `configured:false, provider:"unavailable"`, assist →
  503, mock disabled). The key never existed in repo/frontend/docs (grep
  verified) or logs (provider logs status codes only). **Rotation is NOT
  complete** until: (a) the user revokes the exposed key in the Groq
  console (only the account owner can do this; **confirmed done
  2026-12-29**), (b) a fresh key is placed
  in `backend/.env` (gitignored) by the user, and (c) the API is restarted
  and re-verified (`is_mock=false` + one genuine request) without printing
  or logging the new key. Phase 5 not started.
  **Rotation completed (2026-12-29)**: the user generated a fresh key and
  supplied it as an uploaded env file; it was moved into `backend/.env`
  (gitignored, mode 600) **without being read or printed**, the API was
  restarted (pydantic loads `backend/.env`), and verification passed:
  `/ai/status` → Groq `openai/gpt-oss-120b`, `is_mock=false`; a genuine
  grammar request succeeded; grep confirms no key material in frontend/
  backend code, tests, docs, or responses outside the gitignored `.env`.
  The owner confirmed on 2026-12-29 that the old exposed key was revoked
  in the Groq console; rotation is fully closed. Phase 5 not started
  (at that time).
- **NOT TESTED**: in-browser interaction (no headless browser); responsive
  behaviour verified at class level only.
- **Phase boundary**: no document persistence/history/cloud saving (Phase
  5), no billing, no org features. Stopped after Phase 4 pending approval.

## Open risks

- Production PostgreSQL provisioning (managed service, credentials, SSL, backups)
  is a deployment task (Phase 12). Sandbox verification used a throwaway local
  PG 17.12 cluster; the app itself only needs `DATABASE_URL` set correctly
  (see `backend/.env.example`). SQLite remains only the test fallback.
- Email delivery needs real credentials: no SMTP account exists in this
  environment, so only the development console backend has been exercised
  end-to-end. The SMTP backend (stdlib `smtplib` + `SMTP_*` env vars) is
  implemented and fails closed when unconfigured, but live delivery is
  unverified until credentials are supplied (Phase 12 / pre-production).
- Auth rate limiting is a per-process in-memory store. Correct for single
  instance deployments; multi-instance production should swap in Redis
  (limiter call sites and settings are unchanged by that swap).
- `SECRET_KEY` defaults to a development placeholder. Production MUST set a
  strong random secret via the environment (Phase 12 hardening should also
  refuse to boot with the placeholder when ENVIRONMENT=production).
- Frontend automated component/browser tests are not yet in the stack (no
  headless browser in this sandbox). Phase 2 UI is verified by production
  build + served routes + full API journeys; Phase 12 adds vitest/Playwright.
- **Outstanding manual browser verification (from Phase 8, still open):**
  no headless browser exists in this sandbox, so a human pass is still
  needed for — visual layout at desktop/tablet/mobile widths; in-browser
  flows (AI Studio apply-to-document, editor autosave UX, org-default tone
  badge, Analytics organisation-wide card, Settings plan line, Pricing
  page); keyboard navigation/focus visibility and a screen-reader pass;
  live SMTP delivery of password-reset email (dev uses the console
  backend). Details in the Phase 8 section; automated counterparts were
  verified by build + API E2E.
- AI provider credentials (OpenAI, LanguageTool, Razorpay) are not present; the
  config structure exists but real integration lands in the relevant phases.
- Dashboard statistics/recent-activity are labelled demo placeholders
  (`is_demo=true`) until the documents and AI phases produce real data; the
  two-role practical mapping stores `ORG_ADMIN` for "Admin" (a SUPER_ADMIN can
  still be provisioned directly in the DB for platform operations).
- Logout revokes the session identified by the refresh-token cookie (Phase 2
  design). A Bearer-only logout call without the cookie returns 204 but does
  not revoke server-side; the web client always sends the cookie, and access
  tokens expire in 15 minutes regardless.
- **Real AI verified live (2026-12-29)** against Groq
  `openai/gpt-oss-120b` (JSON mode, ~0.6–1.1s/call). Per-deployment caveats
  remain: `AI_MODEL` must name a model the configured endpoint actually
  serves with JSON mode; the initially supplied key was exposed in chat,
  has been removed from the server environment and verified inert; the
  user replaced it with a fresh key in gitignored `backend/.env` and
  rotation was verified live (configured real provider, genuine grammar
  correction, `is_mock=false`) — the old key's revocation in the Groq
  console was confirmed by the user on 2026-12-29; without a key the
  server fails closed (503) when `AI_MOCK_ENABLED=false`, and uses the
  labelled mock only in non-production when mock is enabled.

## Phase 5 — Documents & Templates (COMPLETE — APPROVED 2026-12-29)

**Approval:** the user manually tested Phase 5 in the browser and approved
it on 2026-12-29. During that manual testing a preview-environment issue
surfaced and was fixed before approval: the Arena preview proxy strips the
`Authorization` and `Cookie` headers in transit, so browser requests arrived
unauthenticated. The frontend now also sends the access token in an
`X-WW-Access-Token` header (accepted by `app/api/deps.py` as an equal
fallback to `Authorization`), cookies in the local dev env use
`SameSite=None; Secure` with the CHIPS `Partitioned` attribute added by the
logging middleware, and the AI Studio no longer conflates a failed status
check with a genuinely unconfigured server. Temporary diagnostic logging
used for this diagnosis was removed after the fix was verified.

### Scope built

- Document management at `/app/documents`: create, debounced server search,
  document-type filter, archive filter, sorts (recently updated, oldest,
  title, word count), grid/list views, pagination (12/page), skeleton /
  empty / error states, and per-item actions — open, rename (modal),
  duplicate, copy plain-text content, archive/unarchive, delete behind a
  confirmation modal.
- Rich-text editor at `/app/documents/:id` (TipTap v2, lazy-loaded):
  editable title, draft-aware debounced (1.2s) autosave with
  Saving/Saved/Failed states and retry banner, last-saved time,
  word/character counts, copy, overflow menu (Improve with AI, Duplicate,
  Archive/Unarchive, Delete), formatting toolbar (bold, italic, underline,
  H1–H3, bullet/numbered lists, inline link popover, undo/redo), `beforeunload`
  warning on unsaved changes, and a 409 conflict banner (Reload mine /
  Overwrite) — formatting persists across reopen because TipTap JSON is
  stored in `documents.content` (JSONB).
- AI Studio handoff: "Improve with AI" navigates to
  `/app/write?documentId=<id>`; the Studio loads the document's plain text
  and shows a linked-document banner. Results stay unapplied (original
  untouched) until the user clicks **Apply to document**, which persists
  through `PATCH /documents` with version guard (409-safe). No AI logic was
  duplicated — the existing Phase 4 endpoints/provider are reused.
- Templates at `/app/templates`: search, category filters, featured-first
  ordering, "Recently used" row (localStorage `ww-recent-templates` ids),
  preview modal (read-only editor), Use Template always creates a new
  document, and personal templates with create/edit/delete (owner-scoped
  DB rows, separate from immutable system templates).
- **18 system templates** shipped in `backend/app/services/templates_data.py`
  (5 professional emails, 3 business reports, 2 academic, 3 job
  applications, 2 proposals, 3 general communication), each genuinely
  written with bracketed placeholders and 2–4 featured.

### Data & security decisions

- `Document` / personal `Template` models + Alembic migration
  `05f1536b51dc` (applied to dev PostgreSQL): owner FK cascade, constrained
  `document_type` / `category` strings, TipTap-JSONB content, server-derived
  `word_count`/`preview`, archive flag, optimistic-concurrency `version`,
  timestamps, user/update/title indexes.
- Backend derives plain text/preview/word count from stored JSON (never
  trusts client counts); updates carry expected `version` → stale writes
  return 409 instead of overwriting newer content.
- Owner-scoped access everywhere: cross-user document/personal-template
  access behaves as not found (404); system-template PATCH/DELETE returns
  403; `use` always creates a new document (never overwrites).
- All endpoints require authentication; schemas strict; deleting a
  document/template returns 204 with `response_model=None`.

### Verification (2026-12-29)

- Backend: `pytest tests -q` → **96 passed** (19 new Phase 5 tests in
  `tests/test_documents_templates.py`: owner scoping/cross-user 404,
  search/filter/sort/pagination, archive, 409 conflict, duplicate
  independence, system-template protection, use-template creation,
  validation; plus Phase 1–4 regressions).
- Frontend: `npm run build` passes (TipTap lazy chunk; known >500 kB
  main-chunk warning only).
- Live E2E against dev PostgreSQL + genuine Groq (`/tmp/e2e_phase5.py`,
  28 checks): login → create/rich content/derived counts → search →
  cross-user 404 → rename+version bump → stale-write 409 → duplicate →
  18 system templates / 6 categories → use system + personal template →
  system PATCH 403 → **document loaded into AI Studio flow, real Groq
  improve (`is_mock=false`), Apply persisted and read back clean** →
  dashboard/AI-status regressions → cleanup. All passed.
- Routes `/app/documents`, `/app/templates`, `/app/write`, `/app`, `/login`
  return 200 on the preview server.

### Known limitations (Phase 5)

- No headless browser in sandbox: editor interaction (formatting toolbar,
  autosave UI states, responsive layout) verified by build + API E2E, not
  by clicking through; recommend a human smoke pass.
- Applying an AI result replaces document formatting with plain paragraphs
  (result is plain text by design of the Phase 4 API).
- Recents, grid/list preference are browser-local (localStorage).
- Bundle >500 kB warning remains (Recharts etc.); TipTap editor chunk is
  lazy-loaded separately.
- In the Arena preview, page reloads may require signing in again because
  the preview proxy strips the refresh cookie; same-origin deployments are
  unaffected (standard Bearer + cookie flow).

## Phase 6 — Basic Organisation Settings (COMPLETE — APPROVED 2026-12-29)

**Approval:** the user approved Phase 6 on 2026-12-29 after reviewing the
organisation profile/preferences, PostgreSQL persistence, role-based access
control, validation, and frontend integration, and accepting the reported
verification (107 backend tests, production build, 17 live E2E checks).
The limitation below is preserved by approval: organisation preferences are
stored and displayed but are **not yet connected to runtime AI Studio
defaults** (e.g. the Studio does not auto-select the organisation's default
tone, and new documents do not auto-apply the default type).

### Scope built

- Organisation profile and workspace preferences, persisted on the existing
  `organizations` table:
  - Name (existing column), plus new `description` and `website_url`
    columns (migration `b218fea343ee`, applied to dev PostgreSQL).
  - Preferences stored in the existing `settings` JSON: **default writing
    tone** (mirrors the AI Studio tones), **default language**
    (`en/hi/es/fr/de`), and **default document type** (mirrors the Phase 5
    document types), with safe defaults (`professional`/`en`/`general`) for
    rows that predate Phase 6.
- Endpoints under `/api/v1/organization`:
  - `GET /organization` — any authenticated user views their own
    organisation; response includes `is_admin` for the caller.
  - `PATCH /organization` — Admin practical role only (SUPER_ADMIN /
    ORG_ADMIN); Employees and Managers (employee-level) receive `403`.
- The organisation is **always resolved from the caller's own
  `organization_id`** — clients never supply an organisation id, so
  cross-organisation reads/writes are impossible by construction. Users
  with no organisation assigned receive `404` on both endpoints.
- Strict validation: blank names rejected, website URL must be absolute
  http(s) when set (empty clears it), tone/language/document-type are
  closed vocabularies, unknown fields rejected (`422`).
- Frontend: new **Organisation** card in the existing Settings page
  (`/settings`) between Profile and Account. Admins get editable controls
  with dirty tracking, client-side validation mirroring the API rules, and
  success/error states; Employees see the same settings read-only with an
  explanatory note; users without an organisation see a clear notice. The
  section degrades gracefully (loading / error + Retry / empty states) and
  follows the existing responsive layout.
- Seed: `app/seed.py` now creates the default "WriteWise Workspace"
  organisation and assigns the demo admin/employee to it (idempotent;
  existing demo users without an organisation are assigned on re-run). The
  seeded dev database was updated accordingly.

### Boundaries respected

- No complex multi-tenancy, billing, subscriptions, audit logs, or advanced
  permission systems. The four-role enum and practical Admin/Employee
  mapping are unchanged; Phase 1–5 functionality untouched (the only
  cross-cutting change is the Phase 5 preview-auth fallback described
  above, kept compatible with existing clients/tests).

### Verification (2026-12-29)

- Backend: `pytest tests -q` → **107 passed** (11 new Phase 6 tests in
  `tests/test_organization.py`: admin read with defaults, employee
  read-only, 401 unauthenticated, 404 without organisation, admin
  update + persistence, partial updates, employee/manager `403`,
  two-organisation isolation, and validation including unknown fields).
- Frontend: `npm run build` passes.
- Live E2E against dev PostgreSQL (`/tmp/e2e_phase6.py`, 17 checks):
  admin/employee reads, employee `403`, unauthenticated `401`, admin
  patch of all fields, employee visibility of patched values, invalid-URL
  `422`, restore of demo values, and Phase 4/5 regressions (AI status,
  dashboard, documents, templates). All passed.
- Persistence across restart verified: API restarted and the organisation
  values were read back unchanged from PostgreSQL.
- Routes `/settings`, `/app/documents`, `/app/write`, `/app` return `200`.

### Known limitations (Phase 6)

- Preferences are stored and displayed; they do not yet change runtime
  behaviour (e.g. the AI Studio does not auto-select the organisation's
  default tone, and new documents do not auto-apply the default type).
  Wiring them into defaults is a natural follow-up, not required here.
- Users who register themselves have no organisation until assigned; the
  UI shows a clear notice rather than an error.
- No headless browser in sandbox: the Settings forms were verified by
  build + API E2E, not clicked through; recommend a human smoke pass
  (admin edit/save, employee read-only view).

## Pre-Phase-7 Integration & Product-Quality Pass (2026-12-29)

Requested before Phase 7 to connect existing features properly. No new
product phase was started; all work is additive on Phases 1–6.

### 1. Organisation preferences wired into workflows

- **AI Studio:** the organisation's default tone is highlighted in the
  tone picker with an "Org default" badge (every tone click remains an
  explicit user choice — overrides always win), and the organisation's
  default language is sent with every AI request. Backend: optional
  `language` (`en/hi/es/fr/de`) on `POST /ai/assist`, threaded through the
  provider abstraction into the prompt ("Write the result in …"). Verified
  live against Groq: an English instruction with `language="hi"` returned
  Hindi (`कृपया रिपोर्ट इस शुक्रवार तक भेजें।`, `is_mock=false`).
- **Document creation:** new documents from My Documents and the Dashboard
  quick action now start with the organisation's default document type.
  Template-based creation is unchanged (the template's type is explicit).
- Users without an organisation (or on any load failure) fall back to
  `general` / no language override — never an error.

### 2. Genuine analytics (demo placeholders removed)

- The Phase 3 dashboard's labelled demo statistics (24 documents / 9,120
  words / quality score…) and fake recent-activity items are **deleted**.
  `GET /dashboard/summary` now computes real aggregates (total/archived
  documents, total words, personal templates) and returns the user's real
  5 most recent documents (clickable). Schema fields `is_demo`,
  `documents_improved`, `words_processed`, `average_quality_score`,
  `recent_activity` were replaced accordingly; the Phase 3 test was updated
  to assert the genuine zero state.
- New `GET /dashboard/analytics` + **Analytics page** (`/app/analytics`,
  nav activated, lazy-loaded with Recharts): totals, average words per
  document, documents by type, and a 14-day "documents updated" series —
  all from persisted rows. Includes loading skeletons, error + Retry, and
  an honest empty state. AI Studio generations are not stored server-side
  and are explicitly not counted (stated on the page) rather than estimated.

### 3. Pricing presentation (no payments)

- New public **`/pricing`** page (linked from the landing nav): three
  tiers with the design system, a prominent "no billing yet" notice,
  indicative planned pricing for paid tiers, disabled **Coming soon**
  buttons, and an FAQ stating plainly that nothing is purchasable and no
  workspace has a paid subscription state. No checkout, no fake
  transactions, no misleading "current plan" claims.
- Landing copy aligned: the aspirational "Subscriptions & Billing /
  Razorpay" feature card became "Simple, Honest Pricing", role points no
  longer claim billing/subscription management, and the onboarding step no
  longer promises plan selection/free trials.

### 4. Consistency

- Dashboard footnote updated ("analytics … are live"); new surfaces follow
  the existing loading/empty/error/permission-state patterns; navigation
  no longer labels Analytics "Soon".

### Verification (2026-12-29)

- Backend: `pytest tests -q` → **114 passed** (7 new: genuine analytics
  empty/persisted/owner-scoped/auth tests + AI language prompt/API tests;
  Phase 3 demo assertions updated to the genuine-data contract).
- Frontend: `npm run build` passes (Analytics lazy chunk).
- Live E2E (`/tmp/e2e_integration.py`, 15 checks): analytics totals
  reconciled exactly against the real document list; creating one document
  moved totals by exactly +1 document / +4 words (then cleaned up); real
  Groq Hindi-language assist succeeded; invalid language `422`; Phase 4–6
  regressions (AI status, organisation, templates) pass.
- Routes `/pricing`, `/app/analytics`, `/`, `/settings` return `200`.

### Known limitations (integration pass)

- AI Studio generations remain unpersisted by design, so analytics cover
  documents/templates only (stated in the UI).
- Organisation language applies automatically with no per-request override
  control in the Studio (no such control existed); tone remains fully
  user-selectable per click.
- No headless browser: new pages verified by build + API E2E + route
  checks; recommend a human smoke pass of Analytics, Pricing, and the
  tone-picker badge.

## Phase 7 — Analytics & Pricing completion (COMPLETE — PENDING APPROVAL 2026-12-29)

Distinct from the integration pass above. The pre-Phase-7 integration pass
(accepted 2026-12-29) had already delivered personal genuine analytics, the
honest pricing presentation, and organisation-preference wiring. Phase 7
completion preserved all of that work unchanged and filled only the
remaining gaps found by comparing the implementation against the original
Phase 7 requirements. Phase 8 has not been started.

### Gap analysis

Remaining unimplemented Phase 7 requirements identified:

- **Organisation-wide analytics** — the landing page promised team-wide
  insight, but only personal analytics existed.
- **Plan transparency** — the stored `plan` value was never surfaced; no
  user could see their organisation's current plan state anywhere.

Deliberately excluded under standing constraints: real payments, checkout,
plan activation, fake transactions, and misleading subscription states.
Style-guide/dictionary tooling from the original roadmap title was not part
of the Phase 7 Analytics/Pricing scope and remains unbuilt — recorded here
rather than claimed.

### Scope built (Phase 7 completion only)

- **Organisation-wide analytics endpoint** — `GET /dashboard/analytics/organization`:
  Admin practical role only (403 otherwise, 404 when the caller has no
  organisation, 401 unauthenticated). Aggregates only the caller's own
  organisation: total/active users, documents, words, archived, plus
  per-member rows (`user_id`, `full_name`, `email`, `documents`, `words`,
  `archived_documents`). Cross-organisation isolation is enforced by
  scoping every query to the caller's `organization_id`.
- **Plan transparency** — `plan` is exposed read-only on
  `GET /organization` (stored value, e.g. `free_trial`); `PATCH` cannot
  change it.
- **Analytics page** gained an Admin-only "Organisation-wide" section
  (loading/error/empty states with retry, org totals, per-member table).
  Employees never see it; the endpoint independently returns 403.
- **Settings** shows the organisation plan honestly ("Free (preview)" —
  "Billing is not enabled yet — nothing is charged") with a link to
  `/pricing`. The pricing page itself is unchanged from the integration
  pass; no billing machinery was added.

### Verification (2026-12-29)

- Backend targeted: `tests/test_analytics.py` + `tests/test_organization.py`
  → **18 passed** (new: admin org aggregation with exact figures, cross-org
  isolation, employee 403, no-org 404, unauthenticated 401, plan exposure).
- Full suite: `pytest tests -q` → **117 passed** (114 integration baseline
  + 3 new).
- Frontend: `npm run build` passes.
- Live E2E (`/tmp/e2e_phase7.py`, 18 checks — **ALL PASSED**): admin org
  totals reconciled exactly against each owner's real document list; a
  document created by the employee moved org totals by exactly
  +1 document / +4 words and updated the employee's member row (cleaned
  up afterwards); employee `403`; unauthenticated `401`; `plan ==
  "free_trial"` on `GET /organization`; personal analytics and real Hindi
  AI generation regressions green. Routes `/`, `/pricing`,
  `/app/analytics`, `/settings` return `200`.

### Known limitations (Phase 7)

- Organisation analytics are computed live from stored documents; AI Studio
  generations remain unpersisted by design, so usage counts cover
  documents/templates only (stated in the UI). No per-member historical
  trend beyond the personal 14-day activity series.
- The plan is display-only: no upgrade path, checkout, or plan enforcement.
  Changing a plan remains a manual database action outside the app.
- No headless browser: the Admin org-wide section is verified by build +
  API E2E. Recommend a human smoke pass: sign in as Admin → Analytics →
  "Organisation-wide" card with member table; sign in as Employee → the
  section must be absent.

## Phase 8 — Testing, Polish & Deployment (COMPLETE — APPROVED 2026-12-29)

Final functional phase before the separate UI/UX redesign. No new features,
no redesign, no palette changes; Phases 1–7 functionality preserved (backend
code unchanged this phase). The original roadmap items for phases 8+ (team
management, subscriptions, platform admin) remain future work and were not
built or claimed.

### Functional regression (2026-12-29)

- Backend suite: `pytest tests -q` → **117 passed**.
- Frontend: `npm run build` passes.
- Live E2E `/tmp/e2e_phase8.py` → **128 checks, ALL PASSED**:
  - Auth: register (confirm-password + terms contract), duplicate rejected,
    short-password 422, wrong-password 401, login, `/me`, refresh rotation
    with replayed-token rejection, forgot/reset (dev token; unknown email
    indistinguishable), pre-reset password invalidated, logout revocation.
  - RBAC/org: employee PATCH 403, view-only GET, admin PATCH 200, invalid
    URL/tone 422, `plan` read-only 422, restore; unauthenticated 401;
    employee org-wide analytics 403.
  - Dashboard: summary shape (user/stats/recent documents) for both roles.
  - AI (real Groq, `is_mock=false` throughout): all **9 operations**
    (grammar, improve, rewrite+style, restructure, tone, shorten, expand,
    summarise+style, analyse with analysis object), all **8 tones**
    (`formal…conversational`), Hindi language output (Devanagari verified),
    and error cases (missing/wrong-op/invalid tone, invalid operation,
    blank text → 422; unauthenticated → 401). Rapid-fire calls intermittently
    hit Groq free-tier burst limits (surfaced as 502); the E2E paces and
    retries transient 502/429s — a single call takes ~0.5s.
  - Documents: create/get/list, search, type filter, title/word-count sorts,
    invalid sort/filter 422, cross-user GET/PATCH/DELETE → 404, AI-apply at
    API level (improve → PATCH → content verified), autosave-style second
    PATCH with version bump, stale-version 409, unknown-field 422,
    duplicate, archive lifecycle (active/archived/all), delete → 404 after.
  - Templates: 18 system templates listed; personal create/get/patch/delete;
    cross-user GET 404; `use` → document (personal and system) with cleanup;
    system-template PATCH/DELETE → 403.
  - Analytics: personal shape + 14-day series; org-wide admin 200.
  - Frontend routes `/`, `/pricing`, `/login`, `/register`,
    `/forgot-password`, `/reset-password`, `/design-system`, `/app`,
    `/app/write`, `/app/documents`, `/app/templates`, `/app/analytics`,
    `/settings`, `/admin/users` → all `200`.
- Persistence: probe document created pre-restart still readable after a
  full API restart (`/tmp/e2e_phase8_persist.py` → **3/3 passed**, then
  cleaned up).

### Bugs found & fixed (polish)

No backend defects were found; all Phase 8 code fixes are frontend copy
honesty/consistency (every visible feature now matches what exists):

- Landing feature cards advertised non-existent capabilities (Style Guide &
  Dictionary, Organisation Memory, department analytics, audit logging,
  "approved" template workflow). Replaced with truthful cards (Documents &
  Editor, Organisation Settings) and corrected texts; Roles cards aligned to
  the practical Admin/Employee capabilities; workflow step 2 rewritten to
  organisation defaults; hero/intro copy no longer mentions style guides,
  terminology or billing.
- Removed Phase-1 scaffolding from the landing page: the "Phase 1 is
  complete…" CTA banner, the footer "Developers / Phase 1 preview" links and
  copyright suffix, and public "Design system" navigation links (the
  `/design-system` route itself is kept for internal reference).
- AuthLayout side-panel copy corrected the same way.
- Removed the unused `comingSoon` "Soon" dead-navigation mechanism from
  `AppShell`/`navItems` (no rendered item used it; every nav entry links to
  a real route).

Test-harness findings (not app bugs), handled in the E2E: registration
requires `confirm_password` + `accept_terms`; dev `Secure` cookies must be
sent explicitly by API test clients over plain HTTP; the login limiter's
shared-IP bucket needs pacing between heavy runs.

### Security & data-integrity checks

- Authentication/session semantics verified live: rotating refresh tokens,
  reuse detection, logout revocation, generic forgot-password responses
  (no account enumeration), dev reset-token hatch hard-gated to
  development + DEBUG + console email (absent in production).
- Authorisation: employee/Admin boundaries re-verified (org PATCH 403,
  org analytics 403, read-only plan); owner isolation for documents and
  personal templates (cross-user → 404); system templates immutable (403);
  organisation analytics scoped to the caller's organisation only.
- Secrets hygiene: `frontend/src` and the production `dist/` bundle scanned
  for key patterns (`gsk_…`, `sk-…`) → **clean**. The UI mentions
  `AI_API_KEY`/`OPENAI_API_KEY` only as variable *names* in mock-mode
  guidance. `backend/.env` is mode 600; a root `.gitignore` now covers
  `.env`, `.env.*` (except `!.env.example`), `node_modules/` and `dist/`.
- Error hygiene: malformed JSON, unknown document IDs and invalid emails
  return generic JSON errors — no tracebacks or HTML error pages.
- Migrations: `alembic heads` == `alembic current` == `b218fea343ee` on the
  dev database; data persisted across an API restart (see above).

### Deployment readiness

- `backend/.env.example` added (placeholders only; includes SECRET_KEY
  generation hint, database, SMTP and Groq/OpenAI-compatible AI settings).
  `frontend/.env.example` verified (`VITE_API_BASE_URL`, placeholder only).
- README gained a **Deployment** section: prerequisites (Python 3.11+, Node
  18+, PostgreSQL 14+), backend commands (`pip install -r requirements.txt`,
  `alembic upgrade head`, `uvicorn app.main:app --host 0.0.0.0 --port 8000`),
  frontend production build (`npm run build` → `dist/`), same-origin proxy
  recommendation, production env checklist (HTTPS cookies, CORS origins,
  `ENVIRONMENT=production`/`DEBUG=false`, `EMAIL_BACKEND=smtp`, Groq key),
  and minimum hosting requirements.
- Not done (needs explicit approval): no public deployment, no paid
  services, no infrastructure changes, no API-key rotation.

### Manual verification still needed (no headless browser in sandbox)

- Visual pass at desktop / tablet / mobile widths (responsive classes and
  the mobile drawer were code-inspected; the only fixed min-width is the
  analytics member table inside an `overflow-x-auto` wrapper).
- In-browser flows: AI Studio apply-to-document clicks, editor autosave UX,
  org-default tone badge, Analytics org-wide card, Settings plan line,
  Pricing page.
- Keyboard navigation / focus visibility and a screen-reader pass (labels,
  `aria-invalid` and icon-button `aria-label`s verified by inspection).
- Live SMTP delivery of password-reset email (dev uses the console backend).

### Known limitations (Phase 8)

- AI generations remain unpersisted by design; analytics cover
  documents/templates only (stated in the UI).
- Plan display is read-only; no billing exists (by design).
- Style guide / dictionary / organisation-memory features from the original
  roadmap remain unbuilt; landing copy no longer advertises them.
- Rate limits are per-process in-memory — run a single uvicorn process (or
  externalise limits) at scale.
- Groq free-tier burst limits can return transient 502s under rapid
  consecutive AI calls (surfaced as provider errors in the UI).
- Dev-preview reloads may require signing in again (proxy strips cookies);
  normal hosting is unaffected and the `X-WW-Access-Token` fallback remains.
- Resolved (previously outstanding from Phase 4): the owner confirmed on
  2026-12-29 that the pre-rotation Groq key was revoked in the provider
  console.
