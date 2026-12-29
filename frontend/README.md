# WriteWise — Frontend (React + TypeScript + Tailwind)

## Run

```bash
cd frontend
npm install
npm run dev          # http://localhost:5173 (binds 0.0.0.0)
```

Build / type-check:

```bash
npm run build        # tsc -b && vite build
npm run typecheck
```

In development Vite proxies `/api` to the FastAPI backend on port 8000.
Copy `.env.example` to `.env` only if you need a different API base.

## Phase 1 deliverables

- **Design tokens** in `tailwind.config.js` — navy, peach, cream, lavender, blue,
  plus the approved typography — Plus Jakarta Sans for headings/navigation
  titles, Inter for body/forms/tables/editor text — card radii and shadows.
- **Component library** in `src/components/ui/` — Logo, Button, Card, Input,
  Textarea, Select, Badge, Avatar, StatCard, Tabs, Modal, Skeleton, ProgressBar,
  and a hand-rolled inline-SVG icon set. Import from `@/components/ui`.
- **Application shell** (`src/components/layout/AppShell.tsx`) — deep-navy sidebar
  (collapses to a drawer on tablet/mobile), white topbar, cream content area.
  Navigation is data-driven so role visibility can be wired in Phase 4.
- **Pages** — `/` landing page with a working tone-switcher demo, and
  `/design-system` living showcase (colours, controls, Recharts validation with
  clearly-labelled sample data, live backend health check).

## Authentication (Phase 2)

- **State** (`src/auth/AuthContext.tsx`): central `AuthProvider` + `useAuth`.
  On load it silently exchanges the HttpOnly refresh cookie for a new access
  token and fetches `/auth/me`; the access token lives in memory only (never
  localStorage). `apiFetch` refreshes-and-retries once on 401.
- **Pages** (`src/pages/auth/`): `/login`, `/register`, `/forgot-password`,
  `/reset-password`, composed with `AuthLayout` (navy brand panel + form card)
  from the Phase 1 design system. Client validation mirrors the backend rules
  for inline feedback; the backend remains authoritative.
- **Route guards** (`src/components/auth/ProtectedRoute.tsx`): protected pages
  require a valid session (intended destination preserved via `?redirect=`);
  login / register / forgot redirect signed-in users onward.
- Landing header reflects session state ("Sign in" ↔ "My account").

## Dashboard & Basic User Roles (Phase 3)

- **`/app` dashboard** (`src/pages/Dashboard.tsx`): personalised welcome
  (name, date, contextual message, prominent Start Writing), stat cards and
  recent activity from `GET /dashboard/summary` (document metrics labelled
  "Demo data"), quick actions. Later-phase modules (AI Writing, Documents,
  Templates, Analytics) appear as inert "Soon"-labelled entries — never fake
  pages or dead buttons.
- **`/settings`** (`src/pages/Settings.tsx`): display-name editing
  (`PATCH /auth/me`, synced into auth state), account info (email, practical
  + stored role, status, member since), logout.
- **`/admin/users`** (`src/pages/AdminUsers.tsx`): Admin-only user table
  (real backend data, debounced search, role/status actions with
  self-protection). Non-admins are blocked by the backend (403) and never see
  the nav entry.
- **App shell**: shared `AppShell` via `getAppNavItems(isAdmin)`
  (`src/components/layout/navItems.tsx`) — real user name/role, logout button,
  responsive drawer. Demo logins: `admin@writewise.example` /
  `employee@writewise.example` (password `DemoPass1`, seeded locally).

There is no frontend component-test runner yet (the final phase will add
browser tests); behaviour is covered by the backend suite and verified
end-to-end against the live API.

## AI Writing Studio (Phase 4)

`/app/write` (`src/pages/AiStudio.tsx`) is a writing workspace — not a
chatbot: a large editor with live word/character counters and selection
support (select a passage and every AI action applies to just that),
an action toolbar (**Improve Writing**, **Fix Grammar**, **Rewrite**
[professional/natural/simple/engaging/restructure], **Summarise**
[short/bullets/key takeaways], **Shorten**, **Expand**, **Change Tone**
[8 tones], **Analyse Writing**), and a result panel with Original/Improved
tabs, an editable result, AI explanation and suggestions, and (for
analysis) a score with grammar/clarity/readability/tone/repetition
assessments. Copy (with feedback), replace-original (selection-aware,
with undo), regenerate, and a two-step clear all perform real actions;
loading, timeout and error states include retry. Calls go to
`POST /api/v1/ai/assist` with a 75s client timeout; nothing is persisted
(document history is Phase 5). When the backend has no AI key configured
it runs a labelled development mock — the Studio shows a demo-mode banner
and "Mock response" badges so mock output is never mistaken for real AI.
The dashboard's *Start Writing* button and *Open AI Studio* quick action
link here, as does the sidebar's **AI Writing** item.
