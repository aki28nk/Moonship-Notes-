# Moonship Notes - QA / Acceptance Pass (v1)

Tester: Edith · Date: 2026-12-21 · Commit: `0de5ea3` (working tree clean)
Spec: `SPEC.md` · Visual reference: `DESIGN_REFERENCE.md` + the 3-screen mockup
Project: `/data/user/0/ai.antigem/files/home/projects/notes-app`

Method: static acceptance against the spec (tokens, elements, interactions, SQL),
plus the real gates (`tsc`, `next build`, `next lint`). Rendered-layout checks
(390px / 1280px in a browser) are listed as PENDING where they need a live session
- the code-level responsive behaviour is recorded instead.

**Overall verdict: NOT READY to call v1 shipped.** The UI slice passes; the sharing
loop is incomplete and cloud mode has never run against a real Supabase project.

---

## 1. Gates

| Check | Result | Evidence |
|---|---|---|
| `pnpm install` | PASS | `node_modules` present, lockfile committed |
| `tsc --noEmit` | PASS | exit 0 |
| `pnpm build` (`next build`) | PASS | compiles, static/dynamic routes generated |
| `pnpm lint` | **FAIL** | no ESLint config; `next lint` opens an interactive setup prompt and exits 1 (`package.json:8`) |

## 2. Design tokens (SPEC 1A) - CSS source of truth `app/globals.css`

| Token | Spec | Found | Result |
|---|---|---|---|
| Dashboard canvas | `#0A0A0A` | `--canvas: #0a0a0a` (l.9) | PASS |
| Surface/menu pill | `#161618` | `--surface: #161618` (l.10) | PASS |
| Hairline border | `#2A2A2E` | `--hairline: #2a2a2e` (l.11) | PASS |
| Primary text | `#FFFFFF` | `--chalk: #ffffff` (l.12) | PASS |
| Muted text | `#8E8E93` | `--muted: #8e8e93` (l.13) | PASS |
| Inactive tab border | `#2C2C2E` | `--tabline: #2c2c2e` (l.14) | PASS |
| Checklist card | `#E67550` | `--card-coral` (l.17) | PASS |
| Media card | `#F8D856` | `--card-solar` (l.18) | PASS (spec 1B says `#F8D954` - spec inconsistency, see D7) |
| Cream card/editor | `#F5EED8` | `--card-cream` (l.19) | PASS |
| Sage list card | `#B8E068` | `--card-sage` (l.20) | PASS |
| Sky image card | `#9EC5E5` | `--card-sky` (l.21) | PASS |
| Card ink / completed / solar timestamp | `#1A1A1A` / `#6B3828` / `#5E5118` | `--ink` / `--ink-done` / `--ink-solar` (l.24-27) | PASS |
| Editor highlight | `#FDE047` | `--highlight: #fde047` (l.30) | PASS |
| Floating toolbar | `rgba(218,210,185,.72)` | `--toolbar` (l.31) + backdrop blur in components | PASS |
| Keyboard bar / keycaps | `#141414` / `#262626` | `--keyboard` / `--keycap` (l.32-33) | PASS |
| Font family | Plus Jakarta Sans / Inter via Google Fonts | `@import` in `globals.css:1`, stack in `tailwind.config.ts` | PASS |
| Card radii | 28-32px | `card: 28px`, `sheet: 32px` (`tailwind.config.ts`) | PASS |
| Dashboard header | 40-44px, 600, -0.03em, lh 1.05 | `text-[42px] font-semibold leading-[1.05] tracking-display` (`dashboard-header.tsx:10`) | PASS |
| Editor title | 38px, 400-500, lh 1.1, -0.02em | `text-[38px] ... leading-[1.1] tracking-[-0.02em]` (`editor-screen.tsx:319`) | PASS |

## 3. Screen 1 - Dashboard (SPEC 1B)

| Item | Result | Notes / evidence |
|---|---|---|
| Stacked "My\nNotes" header | PASS | `dashboard-header.tsx` |
| 44px 4-dot menu button + sheet | PASS vs mockup | 44px `size-11`, rounded-square per `DESIGN_REFERENCE.md`; SPEC text says "circular" (D5) |
| Menu items: AI re-sort, grid/list, categories, profile | PASS | `menu-sheet.tsx:156-176` |
| Filter pills, zero scrollbar, active border + count badge | PASS | `filter-bar.tsx:22-43`, `no-scrollbar` |
| Framer Motion layout filtering | PASS | grid re-orders on filter |
| 2-col bento grid, 12-14px gutters | PASS | `gap-3` = 12px (`note-grid.tsx:48`) |
| Checklist card: optimistic toggle + strikethrough | PASS | `note-card.tsx:61` -> `store.toggleChecklistItem` |
| Image card: relative timestamp, image at bottom | PASS | `note-card.tsx:106`, `relativeTime` in `lib/utils.ts` |
| Full-span collection card: emoji, count, heart | PASS | `collection-card.tsx:30-34` |
| Floating glass dock: 56px black +, mic, 24px inset, blur 20px | PASS | `action-dock.tsx` (`size-14` = 56px, `backdrop-blur-[20px]`, `pb-[max(24px,...)]`) |
| Voice-to-note modal | PASS (fallback) | records with MediaRecorder; transcription needs AI backend (`voice-modal.tsx:117`) |
| Responsive 390px | PENDING (rendered) | mobile-first, fixed dock safe-area aware |
| Responsive 1280px | PASS (code) / PENDING (visual) | grid `md:grid-cols-3 lg:grid-cols-4` (`note-grid.tsx:48`) |

## 4. Screen 2 - Cream editor (SPEC 1C)

| Item | Result | Notes |
|---|---|---|
| Cream sheet, 44px back button, "Shared to" avatars with cream ring, share button | PASS | `editor-screen.tsx`, `avatar-stack.tsx` |
| Desktop 32px rounded container | PASS | `md:rounded-sheet max-w-3xl` (`editor-screen.tsx:281`) |
| Borderless title textarea | PASS | `editor-screen.tsx:319` |
| Mixed blocks: paragraph, bold/italic, checklist, image, freehand SVG | PASS | `block-view.tsx`, `drawing-canvas.tsx` (Bezier smoothing, undo, clear, color) |
| "Tap here to continue" placeholder | PASS | in `editor-screen.tsx` |
| Inline pill: + inserter, camera, pen, list | PASS | `inline-tool-pill.tsx`; inserter has Heading, Checklist, Quote, Divider, AI Summarize |
| Presence pins at collaborator cursor | PASS (realtime presence) | `joinNotePresence` + `hooks/use-presence.ts` |
| Open note merges remote edits | PASS | `editor-screen.tsx:90` -> `subscribeToNote` -> `applyRemoteNote` |
| Concurrent edits don't silently clobber | PASS (contract) | compare-and-set on `updated_at` + `NoteConflictError` handling (`store.tsx:236-251`) |

## 5. Screen 3 - Selection / formatting (SPEC 1D)

| Item | Result | Notes |
|---|---|---|
| Blur veil on unfocused content | PASS | `filter: blur(6px)` (`globals.css:100`) |
| Yellow marker highlight | PASS | `--highlight` |
| Floating toolbar: cut / copy / duplicate | PASS | `selection-toolbar.tsx:18-20` |
| Dark format bar `#141414`, 24px top radius | PASS | `format-bar.tsx` |
| Aa font cycle, swatch, align toggle, 14/16/18 stepper with active white | PASS | `format-bar.tsx:18-89` |

## 6. Backend (SPEC 2) - static review of `supabase/migrations/0001_init.sql`

| Item | Result | Notes |
|---|---|---|
| 5 tables with the specced columns/FKs/defaults | PASS | profiles, categories, notes, note_collaborators, share_links |
| `updated_at` trigger on notes | PASS | `set_updated_at()` + trigger |
| `handle_new_user` profile trigger | PASS | present |
| RLS enabled on every table | PASS | 5/5 (l.202-206) |
| Owner full access | PASS | "Owners manage their notes", "Users manage their own categories", "Note owners manage collaborators/share links" |
| Collaborators read; editors update; viewers read-only | PASS | "Collaborators read shared notes" + "Editors update shared notes" |
| Share links resolvable by token | PASS (SQL) | `resolve_share_link` / `get_shared_note` RPCs; **no UI consumes them** (D2) |
| Storage bucket + per-note policies | PASS | `note-images`, 4 policies (l.314-338) |
| SQL validity | PASS | libpg_query parse, 63 statements (per Ultron; not re-run here) |

## 7. Defects

| # | Severity | Defect | Where to reproduce / fix |
|---|---|---|---|
| D1 | **High** | Cloud mode never verified against a live Supabase project (no env keys, anonymous sign-ins never enabled). Local mode is the only mode that has run. | Requires a Supabase project + `.env.local`; documented in `README.md` |
| D2 | **High** | Sharing is incomplete end to end: the share sheet's invites and links are local UI state, and no route consumes share-link tokens (`resolve_share_link`/`get_shared_note` are unused by the app). | `components/editor/share-sheet.tsx:25` (`invited` state, no repository calls); no `app/share/[token]` route |
| D3 | Medium | `pnpm lint` fails - no ESLint config, and `next lint` starts an interactive prompt (bad for CI). | `package.json:8`; add `eslint.config.mjs` or drop the script |
| D4 | Medium | "AI" features are keyword heuristics, not a model: AI re-sort matches `AI_RULES`, voice transcription shows a fallback message. | `lib/store.tsx:476` (`sortWithAI`), `components/dashboard/voice-modal.tsx:117` |
| D5 | Low | Menu button is a rounded square (`rounded-[14px]`), SPEC 1B says "circular 44px icon button". It matches `DESIGN_REFERENCE.md`, so likely the spec wording is stale. | `components/dashboard/dashboard-header.tsx:19` vs `SPEC.md` 1B |
| D6 | Low | Viewport sets `maximumScale: 1`, which blocks pinch-zoom (accessibility). | `app/layout.tsx:19` |
| D7 | Info | SPEC is internally inconsistent on the media card color: `#F8D856` (1A) vs `#F8D954` (1B). Implementation uses `#F8D856`. | `SPEC.md` 1A vs 1B; `globals.css:18` |
| D8 | Info | No login screen - the client bootstraps an anonymous session. Fine for v1 local, but "Auth" is in the stack and cloud sharing needs real identities. | `lib/store.tsx` session bootstrap |

## 8. What still has to happen before sign-off

1. Run the app against a real Supabase project (D1): sign-in/bootstrap, notes CRUD, realtime merge, conflict retry, storage upload.
2. Wire the share sheet to `createShareLink` / collaborators and add the token landing route (D2).
3. Fix the lint gate (D3).
4. Rendered pass at 390px and 1280px in a browser (dashboard, editor, selection) - interactions + visual diff against the mockup.
5. Product decision on AI scope (D4).
