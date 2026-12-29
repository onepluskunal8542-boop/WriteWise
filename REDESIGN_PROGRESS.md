# WriteWise Premium Editorial Redesign — Progress

Started: 2026-12-29 · Authorised for continuous execution Stages 3–8 on 2026-12-29.
Baseline preserved: `d2de504` · Stage 1: `10adbcd` · Stage 2: `466ef28` · Nothing pushed/deployed.

| Stage | Scope | Status | Gate evidence |
|---|---|---|---|
| 1 | Tokens, typography, shared components | ✅ Complete (`10adbcd`) | Build pass; user approved |
| 2 | App shell, forest sidebar, real workspace, responsive nav | ✅ Complete (`466ef28`) | Build pass; browser E2E 44/44; user approved |
| 3 | Public: Landing, Pricing, Login/Register/Forgot/Reset | ✅ Complete (this commit) | Build pass; browser 21/22 (1 expectation corrected: new registrants honestly show 'No workspace assigned' — verified live 404 state) |
| 4 | Dashboard, My Documents, Document Editor | ✅ Complete (this commit) | Build pass; browser 21/23 + focused overwrite retest PASS (2 initial FAILs were test-string issues: pill shows 'Saved', persistence + server version/content proved saves) |
| 5 | AI Writing Studio | ✅ Complete (this commit) | Build pass; browser 49/51 + 2 explained (uppercase innerText test artefacts; selection re-verified with real keyboard). All 9 ops live on Groq in-browser |
| 6 | Templates & Analytics | ✅ Complete (this commit) | Build pass; browser E2E 25/25 + desktop/tablet/mobile screenshots (create→use→edit→delete lifecycle, search, category tabs, analytics stats/charts/org table, fresh-account empty state) |
| 7 | Admin_users & Settings | ✅ Complete (this commit) | Build pass; browser E2E 35/36 + probe-verified 403 state (sole FAIL = test matching employee's own sidebar name). Role/deactivate/reactivate round-trips, settings saves API-verified + restored |
| 8 | Final consistency, legacy-token removal, full QA | 🔄 In progress | — |

## Stage notes

### Stage 1 (2026-12-29)
Editorial tokens (Paper/Ink/Forest/Dark Forest/Stone/Sage), Fraunces/Inter/Newsreader,
restyled ui/* components with unchanged APIs. Legacy tokens retained temporarily.

### Stage 2 (2026-12-29)
Forest sidebar (full/rail/drawer), workspace name+plan from `GET /organization`,
single in-page H1 per screen, grouped nav, correct active states. Backend untouched.
Browser-verified desktop/tablet/mobile as Admin + Employee (44/44).

### Stage 3 (2026-12-29)
Landing rewritten editorial (Fraunces hero, labelled product-preview ToneDemo with corrected caption, proof-point strip replacing vanity stats, numbered feature rows, truthful two-role section, forest CTA banner/footer). Pricing: all 4 `/signup` CTAs fixed to `/register`, 'Most popular' claim and 'Multiple workspaces' removed, honest no-billing notice retained. AuthLayout: dark-forest panel, Paper canvas, mobile brand header. Auth pages migrated off legacy tokens. Verified in Chromium: tone tabs, pricing CTA -> /register, UI registration (new user honestly shows 'No workspace assigned'), wrong/correct password, forgot/reset states. Screenshots in stage3-shots/.

### Stage 4 (2026-12-29)
Dashboard: dark-forest greeting band (glow blobs + motivational filler removed), one hairline-divided stat row with real backend numbers, neutral type badges, quiet quick actions. Documents: editorial toolbar (search/selects/segmented/view toggle in forest+stone), unified neutral TypeBadge, forest kebab menus, skeleton/empty states restyled, rename+delete migrated to shared Modal. Editor: Newsreader 17px/1.65 writing surface (RichTextEditor restyled), slim toolbar with forest status pills + word/char counters, delete + leave-without-saving migrated to shared Modal (window.confirm eliminated). Autosave/version logic untouched. Browser-verified: search/filter/sort/pagination, grid/list, rename/duplicate/archive/restore, autosave persistence across reload, 409 conflict banner -> custom leave modal -> overwrite saves (server version/content confirmed), editor delete modal. Probe docs cleaned up. Screenshots in stage4-shots/.

### Stage 5 (2026-12-29)
AI Studio restyled as a calm writing environment: Newsreader 17px/1.65 editor + result surfaces, unified forest AI-action toolbar (grouped Rewrite/Summarise/Tone option chips, org-default badge), slim honest banners (mock/unavailable/session/document-handoff), Improved/Original comparison tabs, serif analysis score with forest/amber/red bar semantics, editable output with copy/replace/undo/regenerate/apply flows unchanged, stale footer tip corrected. All 9 backend operations (grammar, improve, rewrite, restructure, summarise, tone, shorten, expand, analyse) verified live against Groq in Chromium (provider openai-compatible · openai/gpt-oss-120b, is_mock=false); all 8 tones in UI (Friendly/Formal run live); selection-aware mode verified with real keyboard selection; AI-to-document handoff verified end-to-end (apply persisted, API-checked, probe doc deleted). Screenshots in stage5-shots/.

### Stage 6 (2026-12-29)
Templates: single neutral category badge (`bg-forest-50 text-forest-700`) replacing the six-colour legacy set, featured system templates de-duplicated into a horizontal scroll strip (the separate "Recently used" section that duplicated All-grid cards was removed — recents still recorded, no longer rendered twice), forest active tab pills, editorial search field, Newsreader card previews, and delete/preview/editor dialogs migrated to the shared `Modal` (Escape/backdrop-closable, `bg-ink/50`). Analytics: five floating icon cards replaced by one hairline-divided stat row (Fraunces tabular numerals, real backend numbers), both BarCharts themed via new shared `lib/chartTheme.ts` (sage activity / forest by-type, Stone grid, muted axis, shared tooltip style), empty state CTAs now use the shared Button, Admin-only organisation table retained with honest "AI generations aren't stored" footer unchanged. Backend untouched. Browser-verified E2E 25/25: personal template create → preview (body shown) → Use Template (navigates to editor with template content) → edit → delete lifecycle, exact-title search, category tab counts, analytics stats/charts/org-wide table as Admin, fresh-account zero-data empty state, responsive desktop/tablet/mobile. Screenshots in stage6-shots/.

Note (pre-existing, not touched): template search is exact-phrase on title/description/content (`needle in title`), so partial-word queries like "proposal" return 0 — shipped backend behaviour, unchanged in this stage.

### Stage 7 (2026-12-29)
Admin Users: editorial table (forest/stone role badges replacing peach/lavender, forest active-status dot, Stone hairlines, Ink text scale), forest-focused search, slim forest success banner; **Deactivate now requires confirmation** via the shared Modal (danger action, Cancel-safe; reactivate stays one-click); below `sm` the table becomes a stacked card list (identity, role, status, joined date, actions all visible — previously actions required horizontal scrolling). Settings: Profile/Organisation/Account cards migrated to Ink/Stone/Forest (selects + textarea editorial fields, forest focus rings, honest "Free (preview) — billing is not enabled yet" plan line with forest pricing link retained, stored-enum role chip neutralised to stone); organisation defaults (tone/language/document type), display-name editing, dirty-state save gating, read-only employee view (disabled fields + explanatory note, no save button) all preserved. Browser-verified E2E 35/36 (1 explained artefact): real count + search narrowing, self-protection disabled buttons, promote/demote round-trip, deactivate confirm→cancel→confirm→reactivate round-trip, profile rename reflected in sidebar, org validation errors (short name, invalid URL), org rename+tone save API-verified and restored, employee RBAC (no Users nav, direct URL shows Admins-only message with zero rows, read-only org settings). All probe mutations restored and API-verified. Screenshots in stage7-shots/.
