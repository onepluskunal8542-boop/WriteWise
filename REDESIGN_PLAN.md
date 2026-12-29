# WriteWise — UI/UX Redesign Plan

**Direction:** Premium Editorial Productivity
**Status:** Audit & plan complete — **awaiting approval. No redesign implementation has started.**
**Date:** 2026-12-29
**Baseline:** functional Phase 1–8 product (all phases COMPLETE — APPROVED)

This document is the preparation deliverable for the product-wide UI/UX
redesign. It records (1) the Git safety checkpoint, (2) a complete audit of
the current interface across all 11 screens, (3) the proposed visual
direction, design system, and screen-by-screen redesign plan, (4) component
reuse strategy, technical risks, and testing strategy, and (5) the
implementation sequence. Nothing in the existing UI or backend was modified
while preparing it.

---

## 1. Git safety checkpoint

| Item | Result |
|---|---|
| Repository | Initialized at workspace root (`/home/user`) on branch `main` |
| Staged files | **133** (complete project source) |
| Baseline commit | `d2de5048318dc6a75bb53b1a1c50d5be75b77438` — "WriteWise baseline — Phases 1-8 complete (pre-redesign checkpoint)", 133 files |
| Remote / push | None configured; **nothing uploaded** |

### Baseline commit — created 2026-12-29

Git identity was initially unset in this environment (commit refused with
"Author identity unknown"); no identity details were invented. The owner
then supplied the identity (`onepluskunal8542-boop
<onepluskunal8542@gmail.com>`, configured locally for this repository), and
the baseline commit was created:

- **Hash:** `d2de5048318dc6a75bb53b1a1c50d5be75b77438`
- **Message:** "WriteWise baseline — Phases 1-8 complete (pre-redesign checkpoint)"
- **Files:** 133 staged files (full Phase 1–8 source; exclusions below)
- **Remote:** none — nothing pushed or uploaded.

This plan file follows as a separate docs commit on top of the baseline, so
the baseline tree remains exactly the approved Phase 1–8 product.

### Ignore-rule audit (verified)

Root `.gitignore` plus nested `backend/.gitignore` and `frontend/.gitignore`:

| Protected content | Covered by | Verified |
|---|---|---|
| `backend/.env` (all secrets, DB credentials, AI key) | root `.env`, `*.env`, `.env.*` | ✅ ignored — not staged |
| Frontend env files (`.env`, `.env.local`, any `name.env`) | root patterns + nested frontend rules | ✅ |
| `svg.env`-style files | root `*.env` (added pre-checkpoint) | ✅ pattern-checked |
| `node_modules/`, `dist/`, `.venv/`, `__pycache__/` | root + nested rules | ✅ not staged |
| Tooling caches (`.cache/`, `.npm/`, `.pytest_cache/`) | root rules | ✅ not staged |
| User uploads (`uploads/` — design reference screenshots) | root `uploads/` | ✅ excluded intentionally |
| Build artifacts (`tsconfig.tsbuildinfo`, `vite.config.js` shadows) | nested frontend rules | ✅ |

Pattern verification (last-match-wins simulation) passed for `backend/.env`,
`frontend/.env`, `.env.local`, `svg.env` (all ignored) and both `.env.example`
templates (**not** ignored, as intended).

### `.env.example` and secret-scan verification

- `backend/.env.example`: placeholders only (`AI_API_KEY=` empty, fake
  `SECRET_KEY`, localhost database URL) ✅
- `frontend/.env.example`: single placeholder (`VITE_API_BASE_URL=/api/v1`) ✅
- Workspace-wide scan for provider key patterns (`gsk_…`, `sk-…`) outside
  `backend/.env`: **no matches** ✅ (the documented demo seed password
  `DemoPass1` appears in seed code/docs by design and is flagged "demo only";
  it is not a credential for any real service.)

**Intentionally excluded from the baseline:** `backend/.env`, dependency
directories, build output, caches, and `uploads/` reference screenshots.

---

## 2. Preservation constraints (non-negotiable)

The redesign changes presentation only. The following must remain intact:

- **All 15 routes:** `/`, `/pricing`, `/design-system`, `/login`, `/register`,
  `/forgot-password`, `/reset-password`, `/app`, `/app/write`,
  `/app/documents`, `/app/documents/:id`, `/app/templates`, `/app/analytics`,
  `/settings`, `/admin/users` (+ catch-all `*` → `/`).
- **Backend APIs & models:** no endpoint, schema, or migration changes.
- **Auth & sessions:** token handling (`src/lib/api.ts`, `AuthContext`),
  CSRF/cookie flow, refresh rotation — untouched.
- **Permissions:** Admin/Employee practical roles enforced server-side as today.
- **Groq AI integration:** real provider calls, all 9 operations, 8 tones,
  org language/tone wiring, document handoff + explicit Apply.
- **Documents/templates/analytics/org settings:** every current interaction
  (autosave, optimistic versioning, archive/duplicate, template use,
  org-wide analytics gating) must survive pixel-for-pixel in behaviour.
- **Honesty rules (from Phase 8):** no mock data as real, no fake
  testimonials/stats, no purchasable-looking pricing, plan shown as free
  preview only.

---

## 3. Current design system (as-is)

**Tokens** (`frontend/tailwind.config.js`): five hues — `navy` (11 steps,
primary dark), `peach` (primary CTA), `cream` (page bg), `lavender`, `blue`.
Radii are large (`xl .875rem`, `2xl 1.25rem`, `3xl 1.75rem`); shadows are
navy-tinted `card`/`card-hover`; one `fade-in` animation; a `.gradient-peach`
utility exists in `index.css`. Scrollbar is navy-tinted.

**Typography today:** Inter (body/UI, 400–700) + Plus Jakarta Sans
(`font-display` headings, 500–800), loaded from Google Fonts in
`index.html`. Competent but generic-SaaS; no serif anywhere.

**Component library** (`src/components/ui/`): Logo, Button, Card (+slots),
Input, Textarea, Select, Badge, Avatar, StatCard, Tabs, Modal, Skeleton,
ProgressBar, icons. Plus layout: `AppShell` (sidebar + topbar + mobile
drawer), `AuthLayout` (split brand panel), `RichTextEditor` (TipTap).

**Reuse gaps (measured):** StatCard, Modal, Tabs, Skeleton, Textarea are each
used by exactly **one** file (largely the design-system showcase itself);
pages hand-roll equivalents instead — bespoke modals (Documents, Editor,
Templates), bespoke selects (3 different `selectClass` recipes), bespoke
stat cards (Dashboard, Analytics), bespoke skeletons, bespoke tabs
(AI Studio). This is the single largest consistency debt.

---

## 4. Screen-by-screen audit

### 4.1 Public Landing Page (`/`)
- **Structure:** sticky header (anchor nav, Sign in / My account, CTA) →
  hero (copy + interactive `ToneDemo` tabs) → stats band → Features grid
  (8 cards) → Roles (4 cards) → How-it-works (3 steps) → dark CTA banner →
  footer.
- **Functionality:** anchor scroll (`#features/#roles/#workflow`); live
  tone-demo widget (static samples); all CTAs route to real pages.
- **Visual problems:** **P1** — ToneDemo caption still says "Full AI arrives
  in Phase 5" (stale; AI shipped in Phase 4). **P1** — stats band shows
  vanity figures ("28 Product modules", "12 Phased delivery plan") that
  don't describe the product. Generic SaaS card grid; lavender/peach badge
  chips; navy CTA banner with rounded-3xl.
- **Responsive:** hero stacks; grids collapse 4→2→1; header nav hidden on
  mobile (only logo + CTA remain — acceptable but bare).

### 4.2 Login / auth screens (`/login`, `/register`, `/forgot-password`, `/reset-password`)
- **Structure:** `AuthLayout` split screen — dark navy brand panel
  (logo, headline, value points, decorative circles) + cream form area.
- **Functionality:** exemplary — client+server validation mapping,
  session-expired notice, sanitized post-login redirect, loading submit,
  remember-me, password visibility is absent (fine), dev-token helper text
  on reset. Register/forgot/reset share the same shell and quality.
- **Components:** AuthLayout, AuthAlert, Button, Input (labelled, `aria-invalid`).
- **Visual problems:** heavy dark panel dominates; peach links/checkbox
  accent reads dated; brand panel points are generic. No functional issues.
- **Responsive:** panel hidden below `lg`; form card full-width — works, but
  mobile loses all brand context (logo only in form header area via panel? panel hidden entirely — verify logo presence on mobile during redesign).

### 4.3 Dashboard (`/app`)
- **Structure:** navy welcome band (date, greeting, rotating motivational
  line, Start Writing) → 4 stat cards → Recent documents (⅔) + Quick
  actions (⅓).
- **Functionality:** genuine summary API; New-document honours org default
  type; all quick actions real.
- **Visual problems:** decorative blurred peach/lavender glow blobs (generic
  AI-dashboard aesthetic the new direction explicitly avoids); rainbow icon
  tiles (lavender/peach/navy/green); per-type pill hues; motivational quote
  is filler content; loading is plain text (Skeleton component unused).
- **Responsive:** stats 2→4 cols, grid stacks — sound.

### 4.4 AI Writing Studio (`/app/write`)
- **Structure:** header + New-writing (two-click clear) → up to four banner
  kinds stacked (mock, unconfigured, session/connection, doc-handoff) →
  actions toolbar card (8 actions; expandable Rewrite/Summarise/Tone chip
  groups; org-default tone badge + org-language note) → editor/output
  2-column cards (word/char counts, selection mode, tabs Improved/Original,
  busy/error/empty states, analysis panel with score, explanation callout,
  suggestions, action footer incl. Apply to document).
- **Functionality:** the richest screen — selection-aware processing,
  replace-in-place with undo, copy fallback, regenerate, handoff apply with
  409 handling, honest mock/unconfigured/session states. **Preserve all.**
- **Visual problems:** **P1** — footer tip says documents/cloud saving
  "arrive in the next phase" (false since Phase 5). Banner stack can reach
  80px+ of chrome before the editor. Pill chips everywhere; per-action icon
  colors (peach/navy/lavender); lavender explanation box; score bar
  green/peach/red. Two-click clear is non-standard.
- **Responsive:** columns stack on mobile (editor then output — long scroll);
  toolbar wraps well.

### 4.5 My Documents (`/app/documents`)
- **Structure:** header (count, New) → controls (search, type select, sort
  select, Active/Archived/All segmented pill, grid/list toggle) → skeleton
  grid / empty states → card grid **or** list rows → pagination; kebab menu
  (Open, Duplicate, Copy content, Rename, Archive/Restore, Delete); rename
  and delete-confirm modals.
- **Functionality:** complete — debounced search, server filters/sorts,
  page reset on filter change, org default type, busy states.
- **Visual problems:** **type-badge colours disagree with Dashboard's pills
  for the same document types** (email/essay swap hues — see §5); card body
  is a clickable `div` wrapping a button (a11y smell); modal/menu styling
  bespoke (Modal component unused); skeleton pills.
- **Responsive:** controls wrap; list view hides words/time on small
  screens — good. Reference direction (table-first) maps well to list view.

### 4.6 Document Editor (`/app/documents/:id`)
- **Structure:** toolbar card (back, borderless title input, save-state
  pill, word/char count; second row: type select, last-saved, archived
  badge, Copy / Improve with AI, kebab) → conflict/failed banners →
  TipTap surface card; delete modal.
- **Functionality:** exemplary autosave (1.2s debounce, optimistic version,
  edit-during-save requeue, before-unload guard, save-before-AI handoff,
  conflict reload/overwrite). **Preserve all.**
- **Visual problems:** two-row card toolbar is heavy; title input styling
  unrelated to form Inputs elsewhere; save-state in 4 colours; leaving with
  unsaved changes uses native `window.confirm` (inconsistent with custom
  modals everywhere else).
- **Responsive:** meta labels hide on mobile; writing column `max-w-5xl` —
  sound.

### 4.7 Templates (`/app/templates`)
- **Structure:** header (count, New Template) → search + pill tabs
  (All / My Templates / 6 categories) → Featured, Recently used, All
  sections of identical cards (category badge, Featured star, edit/delete
  icon buttons, title, description, 4-line preview, Preview/Use actions);
  preview modal (read-only editor), editor modal (fields + editor), delete
  modal.
- **Functionality:** category/scope server filtering, localStorage recents
  (the app's only non-sensitive storage), use→document navigation.
- **Visual problems:** in the default view the same template card renders
  up to **three times** (Featured + Recent + All) — duplication fatigue;
  third badge colour-map; pill-tab row wraps to two lines on mobile;
  modal-over-modal flow (preview → edit).
- **Responsive:** grids collapse cleanly; tabs wrap.

### 4.8 Analytics (`/app/analytics`)
- **Structure:** 5 skeleton/stat cards → empty state **or** two Recharts
  bar charts (14-day activity; by type) → Admin organisation-wide card
  (inline totals + member table) → honesty footnote.
- **Functionality:** genuine persisted data only; independent org loading
  with own error/retry; employee-safe.
- **Visual problems:** chart colours hard-coded outside the token system
  (`#F58E68`, `#17243B`, `#E9E5F6`); two charts use different bar colours
  without semantic reason; empty-state buttons are hand-rolled pills
  (Button component bypassed); stat icon rainbow (incl. duplicated Layers
  icon); 5-across stat grid is cramped at `lg` within `max-w-6xl`.
- **Responsive:** charts fluid; member table scrolls horizontally
  (`min-w-[560px]` inside `overflow-x-auto` — intentional, keep pattern).

### 4.9 Admin User Management (`/admin/users`)
- **Structure:** header (count + debounced search) → error/notice banners →
  users table card (Avatar+name+"You" chip, role pill + stored-role
  sublabel, access dot, joined date, Make admin/employee + Deactivate/
  Reactivate buttons; "Protected" for super_admins) → explanatory footnote.
- **Functionality:** complete for MVP roles; self-protection rules encoded
  (disabled + tooltip titles); 403 handled gracefully.
- **Visual problems:** another role-colour mapping (admin=peach,
  employee=lavender); banner radius `rounded-xl` vs `rounded-2xl`
  elsewhere; plain-text loading (no skeleton); cramped dual-button actions
  on narrow rows; stored enum (`org_admin`) shown to users at `lg`.
- **Responsive:** Access column hidden <md, Joined <sm — good bones.

### 4.10 Organisation Settings (`/settings`)
- **Structure:** Profile card (display-name form, read-only email) →
  Organisation card (name, description textarea, website, plan line,
  3-column default tone/language/document-type selects, dirty-gated save,
  admin gating with disabled fields + hints, no-org and error states) →
  Account card (role + stored-enum chip, status, member since, logout).
- **Functionality:** validation mirrors server; view-only employee mode is
  honest and clear.
- **Visual problems:** third `selectClass` recipe (focus ring
  `peach-400/50` vs `peach-100` elsewhere); raw `<textarea>` beside the
  Textarea component; plan line buried mid-form; stored role enum exposed
  as a chip (jargon); duplicate success/error banner pattern ×2 on page.
- **Responsive:** selects stack 3→1; forms single-column — fine.

### 4.11 Pricing (`/pricing`)
- **Structure:** mini header → hero (badge, headline, honesty notice) →
  3 tier cards (₹0 Starter with live CTA; ₹499 Professional and ₹999/seat
  Team with disabled Coming-soon) → FAQ cards → CTA → simple footer.
- **Functionality:** presentation-only by design (correct per honesty rules).
- **Bugs found (fix in redesign, P0):** **all four signup CTAs link to
  `/signup`, which is not a route** — the catch-all bounces users to `/`
  instead of `/register`. Phase 8 route checks missed this because the Vite
  fallback returns 200 for every path. **P1:** "Most popular · planned"
  badge decorates an unpurchasable tier; `font-body` class references a
  non-existent token; tier feature lists name planned capabilities
  (acceptable given "planned" labelling, but "Multiple workspaces"
  contradicts the single-workspace product).
- **Responsive:** tiers stack; header nav hides on mobile — fine.

### 4.12 Shared shell (`AppShell`, `AuthLayout`, nav)
- Sidebar: logo, workspace pill with **hard-coded "Trial" badge**, nav
  (all real routes; Users admin-only), user card + logout. Mobile drawer
  with backdrop; topbar carries page title/subtitle.
- **Problems:** every page passes `workspaceName="WriteWise Workspace"`
  (8 call sites) — wrong for any other organisation; the "Trial" pill is
  static text unrelated to the real `plan` value surfaced in Phase 7;
  sidebar active-state is a dark block (heavy vs editorial direction);
  topbar title duplicates each page's own `<h2>` heading (two headings per
  screen — hierarchy noise).

---

## 5. Cross-cutting findings (priority order)

- **P0 — Broken signup path:** Pricing CTAs → `/signup` (no such route;
  catch-all sends users to `/`). Fix to `/register` during redesign.
- **P1 — Stale copy:** ToneDemo caption ("Full AI arrives in Phase 5"),
  AI Studio footer tip ("cloud saving arrive in the next phase"), Landing
  vanity stats strip (28 modules / 12-phase plan).
- **P1 — Colour semantics diverge by screen:** four separate badge/pill
  colour maps (Dashboard, Documents, Templates, Admin) assign different
  hues to the same concepts. Needs one shared map (or neutral editorial
  treatment — see §6).
- **P1 — Hard-coded shell data:** workspace name constant on 8 pages;
  static "Trial" pill ignoring the real stored plan.
- **P2 — Component bypass:** Modal/Tabs/Select/Skeleton/StatCard/Textarea
  largely unused; pages hand-roll equivalents with drifting styles
  (3 select recipes, 2 banner radii, 3 focus-ring treatments).
- **P2 — Decorative excess vs new direction:** glow-blur blobs (Dashboard),
  gradient utility, rainbow icon tiles, pill badges/chips as default
  accent, `rounded-3xl` surfaces.
- **P2 — Native `window.confirm`** in the editor vs custom modals elsewhere.
- **P2 — Duplicated helpers:** `formatRelative` copied into Dashboard and
  Documents; word-counting duplicated in AI Studio.
- **P3 — Jargon leaks:** stored role enum (`org_admin`) shown in Settings
  and Admin; "Most popular · planned" on an unpurchasable tier.

---

## 6. New visual direction — Premium Editorial Productivity

**Principles** (references are quality bars, not layouts to copy):
Linear-grade consistency of spacing/type/interaction · Notion-calm writing
surfaces · Grammarly-focused tool chrome · editorial typography, whitespace
and hierarchy (serif display, restrained colour, hairline rules over boxes).

**Palette** (adopted as specified):

| Token | Value | Role |
|---|---|---|
| Paper | `#F7F7F3` | App canvas / page background |
| Ink | `#222722` | Primary text, headings, dark surfaces |
| Forest | `#315C4C` | Primary actions, selected states, deep panels |
| Stone | `#E8E9E1` | Borders, dividers, subtle alt surfaces |
| Sage | `#D7E4D9` | Success/selected tints, soft highlights |
| White | `#FFFFFF` | Cards, editor surface |

Usage: ~70% Paper/White neutrals, Ink for text and emphasis, Forest as the
single action colour, Sage/Stone only as tints. The current navy/peach/
cream/lavender/blue system retires entirely; status colours (success/
warning/error) derive from Forest/Sage family plus restrained amber/red
only where semantic (error, conflict). Badge system collapses to one
neutral treatment (Stone bg + Ink text) with colour-only-for-status —
eliminating the four-way colour-map divergence by design.

**Avoid list compliance:** no purple gradients, no neon, no glassmorphism,
no decorative illustration clutter. Radii become deliberate and small
(4/8/12px scale; cards 12px max — replacing pervasive 20–28px rounding).
Shadows: hairline borders do the work; one soft lift shadow reserved for
menus/modals. Motion: 150ms ease fades only, honouring
`prefers-reduced-motion`.

**Typography** (chosen now, explained here as required):
- **Display/headings — Fraunces** (Google Fonts, variable optical size):
  a contemporary editorial serif with warmth and character. It gives
  headlines (landing, page titles, stat numerals) a publications-grade
  voice that immediately separates WriteWise from generic SaaS dashboards,
  while staying professional at 500–600 weights. This matches the supplied
  landing reference's serif headline treatment.
- **UI/body — Inter** (retained from today): Linear-grade neutrality,
  excellent legibility at 13–15px, tabular figures for tables/analytics.
  Keeping it removes migration risk for dense UI text; the distinctiveness
  comes from Fraunces + palette, not from exotic UI sans.
- **Editor/document text — Newsreader** (Google Fonts): a serif designed
  for screen reading; at 17px/1.65 it makes long-form writing feel
  editorial (Notion-calm, publication-warm) and visually distinct from the
  surrounding chrome. (Lora/Source Serif 4 were the runners-up; Newsreader's
  softer contrast reads better on screen.)
- **Labels/eyebrows:** Inter 11–12px uppercase, letter-spaced — no extra
  mono face needed.
- **Scale:** display 40–48/1.05 · page titles 28–32 · section 20–24 ·
  card titles 16–18 · UI body 15 · editor 17 · captions 12–13. All numerals
  tabular where aligned.
- **Loading:** extend the existing Google Fonts `<link>` in `index.html`
  (Fraunces + Newsreader added, `display=swap`); self-hosting is a later
  production optimisation, not a redesign blocker.

**Imagery:** deep-green editorial photography (per the landing reference)
for the landing hero panel and subtle auth accents — real/sourceable
photography, no generic illustrations. **No fabricated testimonials,
avatars, or metrics** (Phase 8 honesty rules carry over); the reference's
quote card must not be copied with invented endorsements.

---

## 7. Design-system proposal

**Token migration:** introduce `paper/ink/forest/stone/sage` (+ white) in
`tailwind.config.js`, new `font-display` (Fraunces), `font-sans` (Inter),
`font-editor` (Newsreader); mechanical class rename across files done once
in Step 0 (build gate after), then screen-by-screen restyle. Old tokens are
not aliased — the rename is total, keeping the codebase single-sourced.

**Component strategy — evolve, don't replace:** every existing `ui/*`
component keeps its public API and gains the editorial treatment
(Button: Forest primary, hairline secondary, small radius; Input/Select/
Textarea: unified 40px height, Stone border, Forest focus ring; Card:
White on Paper with hairline Stone border, 12px radius; Badge: neutral
Stone treatment + status variants; Tabs/SegmentedControl from existing
Tabs; Modal adopted everywhere (replacing 5 hand-rolled dialogs);
Skeleton adopted for all loading states; StatCard adopted for Dashboard +
Analytics; new small shared pieces extracted from existing patterns:
`KebabMenu`, `EmptyState`, `Notice` (banner), `TypeBadge` (single colour
source), `ChartTheme` constants for Recharts.)

**Shell:** slim sidebar (Paper/White, hairline right border, Ink text,
Forest active indicator bar instead of filled block), workspace name +
plan fetched from the existing `/organization` endpoint (killing the
8-page hard-coded constant and static "Trial" pill), single page-title
source (topbar **or** in-page heading — recommend in-page Fraunces H1 with
topbar carrying breadcrumbs/actions only), mobile drawer retained.

---

## 8. Screen-by-screen redesign plan

Preservation rule for every screen: identical routes, API calls, state
logic, and interactions — only structure, tokens, typography, and spacing
change. Reference adaptations noted per screen.

1. **Landing** — Editorial hero: Fraunces headline left, deep-green
   botanical imagery panel right (per reference), honest proof points
   (real features) replacing vanity stats; ToneDemo restyled as an
   "invite to try" card with corrected caption; features as numbered
   editorial rows/list rather than rainbow icon cards; roles simplified to
   the truthful two practical tiers with stored-role detail as fine print;
   workflow numbered steps retained; CTA banner in Forest with Paper text;
   footer cleaned. Imagery from licensed/generated botanical photography.
2. **Auth (Login/Register/Forgot/Reset)** — calm Paper canvas; left brand
   column becomes quiet Forest-tinted panel with Fraunces headline and
   three honest value lines; form column centred, 15px Inter, Forest
   focus rings; mobile keeps a compact brand header (fixing today's
   brand-less mobile view). All validation/session logic unchanged.
3. **Dashboard** — Frost-style focus: greeting headline (Fraunces) over a
   calm stats row (hairline-separated numerals, no rainbow tiles), recent
   documents as a clean list (adapted from Documents reference rows),
   quick actions as a quiet action list. Glow blobs and motivational
   filler removed; greeting + date retained.
4. **AI Studio** — Grammarly-reference three-zone feel within current
   capabilities: actions as a persistent left rail (grouped: Improve,
   Grammar, Rewrite▾, Summarise▾, Tone▾, Shorten, Expand, Analyse); centre
   writing surface (Newsreader-capable textarea typography, selection
   affordance); right results column (tabs, analysis panel with serif
   score, suggestions). Banners consolidate into one slim status line.
   All flows (selection, undo, apply, banners' honesty states) preserved;
   outdated footer tip removed.
5. **My Documents** — table-first per reference: toolbar (search, type,
   sort, archive segmented, view toggle) over a proper data table
   (Title / Type / Words / Updated / actions) with the existing kebab
   actions; grid view retained as secondary. Single neutral `TypeBadge`.
   Card-click a11y fixed (row anchors).
6. **Document Editor** — distraction-free column: slim single-row toolbar
   (back, title, save state, primary actions), Newsreader body text at
   17px on White, conflict/failed notices as slim banners, custom modal
   replacing `window.confirm`. Autosave logic untouched.
7. **Templates** — library with left category rail (desktop) / chips
   (mobile); sections de-duplicated (Featured strip = horizontal scroll
   row, then single All grid — no triple rendering); cards get calm
   preview typography, one Use action + overflow menu; preview/editor
   modals adopted from shared Modal.
8. **Analytics** — editorial data page: Fraunces numerals, hairline stat
   row (5 stats, no tiles), charts re-themed via shared `ChartTheme`
   (Forest bars, Stone grid), org-wide card becomes a proper table section
   for admins; empty state uses shared Button/EmptyState.
9. **Admin users** — clean data table (Linear-style): avatar+name, role
   (neutral badge; stored enum dropped from UI), access dot, joined,
   actions as quiet text buttons with overflow on small screens; skeleton
   loading; consistent banner radii.
10. **Settings** — two calm cards (Profile, Organisation) + Account detail
    list; shared Select/Textarea components (one focus treatment);
    plan line promoted to a proper "Workspace plan" row with pricing
    link; stored-enum chip removed (practical label only).
11. **Pricing** — editorial pricing: Fraunces headline, three tiers with
    Forest-highlighted middle, honest "planned" labelling retained
    (remove "Most popular" claim), **`/signup` → `/register` fixed
    everywhere**, FAQ as clean accordion-style list (static expansion, no
    new JS behaviour needed beyond details/summary or existing patterns).

**Responsive behaviour (all screens):** breakpoints retained (sm/md/lg);
sidebar→drawer <lg; tables scroll within cards (existing pattern);
AI Studio rail collapses to top toolbar <lg; landing imagery stacks below
copy; touch targets ≥40px on primary actions. The outstanding Phase 8
manual device checklist is re-run as the redesign's verification gate.

---

## 9. Component reuse strategy

1. Restyle the existing `ui/*` library once (Step 0/1); pages then stop
   hand-rolling: Modal ×5 dialogs, Select ×3 recipes, stat cards ×2,
   skeletons ×4, tabs ×2, banners ×6 variants → single components.
2. Extract shared patterns where duplication is measured: `formatRelative`
   (Dashboard ≡ Documents), type-badge styling (4 maps → `TypeBadge`),
   kebab menu (Documents ≡ Editor), chart theme constants.
3. Keep `api.ts`, `AuthContext`, hooks, and all page state logic untouched;
   component swaps are presentational (props in, markup out).
4. `DesignSystem` page becomes the living reference for the new tokens
   (route retained; content updated in Step 7, not before).

## 10. Technical risks & mitigations

| Risk | Mitigation |
|---|---|
| Token rename touches every className (build breakage mid-flight) | Mechanical rename in Step 0 with immediate build gate; screen steps after |
| TipTap editor restyle could disturb editing behaviour | Style via CSS classes only; no editor config changes; manual editor smoke per step |
| Recharts theming (hard-coded hex today) | Central `ChartTheme`; visual check both charts |
| Font loading (FOUT, Google Fonts dependency) | `display=swap` already used; fallbacks specified; self-host later |
| Visual regressions without a browser in sandbox | Route-by-route checklist screenshots by owner at each gate (Phase 8 manual list applies) |
| Accidental behaviour drift while restyling | Backend/API layer untouched; Phase 8 E2E re-run adapted (routes + key flows) each gate; backend suite must stay 117 green |
| `/signup` → `/register` fix alters a (broken) behaviour | Intentional, behaviour-preserving fix; covered by route checks |

## 11. Testing strategy

- **Per step:** `npm run build` (tsc + vite) green before moving on.
- **Backend:** untouched — full suite (`pytest tests -q`, 117) re-run at
  the end to prove no drift.
- **Functional:** adapted Phase 8 live E2E (auth, AI ops/tones, documents,
  templates, analytics, org) re-run against the restyled frontend build;
  route sweep incl. corrected `/register` CTAs.
- **Visual/responsive:** owner-run viewport matrix (desktop/tablet/mobile)
  closing the outstanding Phase 8 manual checklist items screen by screen.
- **Accessibility:** labels/`aria-invalid` retained from shared components;
  focus-visible rings on all interactive elements; Ink-on-Paper and
  Forest-on-White contrast verified (both exceed WCAG AA for text);
  keyboard paths through menus/modals (Esc closes, focus returned).
- **Honesty sweep:** final grep for stale copy (phase references, vanity
  stats, gradient/glow classes) before completion.

## 12. Implementation sequence (each step gated by build + smoke)

0. **Foundation:** tokens (palette, radii, shadows, fonts in
   `tailwind.config.js` + `index.html` + `index.css`), mechanical class
   rename, base component restyles (Button/Input/Select/Textarea/Card/
   Badge). Gate: build + landing/auth visual pass.
1. **Shell:** AppShell (real workspace name/plan, slim editorial sidebar),
   AuthLayout. Gate: all authenticated pages navigable.
2. **Public:** Landing (imagery, honest proof points, ToneDemo caption
   fix), Pricing (incl. `/signup` fix), auth screens.
3. **Workspace core:** Dashboard → Documents (+shared Modal/KebabMenu/
   TypeBadge) → Document Editor (custom confirm, slim toolbar).
4. **AI Studio:** three-zone layout, consolidated status line, restyled
   analysis panel. Gate: full AI flow + doc-apply smoke.
5. **Library & insights:** Templates (de-duplicated sections) → Analytics
   (ChartTheme, shared stats/empty states).
6. **Admin & settings:** Admin users table polish; Settings (shared
   components, plan row, jargon removal).
7. **Polish & proof:** responsive/a11y pass, DesignSystem page update,
   full regression (backend suite + adapted E2E + route sweep), docs
   (IMPLEMENTATION_RECORD + README), completion report.

---

## Appendix — preservation checklist

Routes (15 + catch-all) · API client & auth context · CSRF/refresh flow ·
9 AI operations + 8 tones + org tone/language defaults · selection-aware
AI editing + undo + doc apply · autosave + optimistic versioning +
conflict flows · search/filter/sort/pagination · archive/duplicate/delete
with confirms · template use/recents · personal + org analytics gating ·
org profile/preferences with admin-only writes · plan read-only honesty ·
admin user role/status management · all loading/empty/error/success states.

**Stop condition honoured:** this plan is submitted for review. No UI,
backend, or component changes have been made; redesign implementation
begins only on explicit approval.
