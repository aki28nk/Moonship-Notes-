# Dev squad assignment - Notes & Knowledge App

Project dir: `/data/user/0/ai.antigem/files/home/projects/notes-app`
Full spec: `SPEC.md` in this folder (visual reference image is in the Dev squad chat).

---

## Task 1 - Ultron (Backend developer)
**Title:** Scaffold the notes app + Supabase schema, RLS and client wiring
**Brief:** Work in the project dir. Read SPEC.md section 2.
1. Scaffold a Next.js (App Router, TypeScript, Tailwind) project in place with pnpm; install `@supabase/supabase-js`, `@supabase/ssr`, `lucide-react`, `framer-motion`.
2. Write `supabase/migrations/0001_init.sql`: the five tables from the spec exactly (profiles, categories, notes, note_collaborators, share_links) plus indexes, an `updated_at` trigger for notes, and a `handle_new_user` trigger to create a profile from `auth.users`.
3. Enable RLS on every table with policies: owners full access; collaborators read/update notes they are on (viewer = read only); share links resolved by token; categories are per-user.
4. Add `lib/supabase/client.ts` + `server.ts` helpers and a `database.types.ts`.
5. Document env vars in `.env.example` (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`).
**Done when:** the project builds, SQL is syntactically valid, every table has RLS + policies, and a short README section explains how to apply the migration.

## Task 2 - Max (Developer)
**Title:** Build the three UI screens pixel-faithful to the reference
**Brief:** Work in the project dir. Read SPEC.md section 1 and match every token exactly.
1. Dashboard (`/`): stacked "My\nNotes" header, 44px 4-dot menu button with bottom sheet (Re-sort with AI, Grid/List, Manage Categories, Profile), filter pills with count badge + zero scrollbar, Framer Motion `layout` filtering, 2-col bento grid (checklist card with optimistic checkbox toggle + strikethrough, image card with relative timestamp, full-span collection card with emoji + note count + heart), floating glass dock with 56px black "+" and mic buttons.
2. Editor (`/notes/[id]`): warm cream sheet, back button, "Shared to" overlapping avatars with cream ring, share button, borderless title textarea, block system (paragraph, checklist, image, freehand SVG drawing), "Tap here to continue" placeholder, inline tool pill (+ inserter, camera, pen/draw with Bezier smoothing + undo/clear/color, list toggle).
3. Selection mode: blur veil on unfocused content, `#FDE047` marker highlight, floating cut/copy/duplicate toolbar above selection, dark bottom formatting bar (#141414, Aa font cycle, color swatch, align toggle, 14/16/18 size stepper).
4. Use mock data through a small typed store so Ultron can swap in Supabase later.
**Done when:** `pnpm build` passes, all three screens match the spec tokens, and the interactions (filtering, checkbox, drawing, selection toolbar) work.

## Task 3 - Edith (Tester)
**Title:** Acceptance test pass on the notes app
**Brief:** Read SPEC.md and produce `QA.md` in the project dir: every spec bullet mapped to a test case (token values, screen elements, interactions, RLS policies in the SQL). Run install/build/lint, verify exact hex values in the CSS, check responsive layout at 390px and 1280px, and list defects with severity and file/line.
**Done when:** QA.md has a pass/fail per item plus a defect list, and the build result is recorded.

---
Dependency: Task 2 needs Task 1 (project scaffold). Task 3 needs Tasks 1 + 2.
