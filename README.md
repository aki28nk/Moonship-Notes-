# Moonship Notes

A mobile-first notes and knowledge app: a dark bento dashboard, a warm cream collaborative editor, AI-powered categorisation, and real-time sharing.

> Status: v1 in progress. Features and screenshots will be filled in as the build lands.

## What it does

- **Bento dashboard** - notes and collections in a 2-column grid, filterable by category, with inline checklist toggles and favorites.
- **Collaborative editor** - mixed blocks (paragraphs, checklists, images, freehand SVG drawings), live collaborator presence, and a selection/formatting mode with marker highlights.
- **AI categorisation** - notes sorted into categories automatically, with editable AI-generated categories.
- **Sharing** - collaborators with viewer/editor roles, plus tokenised share links.
- **Voice notes** - record straight from the dashboard dock.

## Tech stack

- **Frontend:** Next.js (App Router), TypeScript, Tailwind CSS, Framer Motion, Lucide icons
- **Backend:** Supabase - PostgreSQL, Auth, Realtime, Storage
- **Data model:** `profiles`, `categories`, `notes`, `note_collaborators`, `share_links` with Row Level Security

## Project structure

```
app/            Next.js routes and layout
components/     UI components (dashboard, editor)
hooks/          React hooks (presence, ...)
lib/            Types, store, Supabase clients, utilities
SPEC.md         Full product and design specification
DESIGN_REFERENCE.md  Screen-by-screen breakdown of the visual reference
```

## Getting started

```bash
pnpm install
cp .env.example .env.local   # add your Supabase URL + anon key
pnpm dev
```

`NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` are required. Database migrations live in `supabase/migrations/` - apply them to your Supabase project before running.

### Cloud mode (optional)

Without env vars the app runs on the local demo store. To connect the backend:

1. Apply `supabase/migrations/0001_init.sql` (see `supabase/README.md`).
2. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` in `.env.local`.
3. Enable **anonymous sign-ins** in the Supabase dashboard (Authentication → Sign In / Providers) so the app can open a session before the auth screens land.

When a session exists, notes and categories load from Supabase and local edits sync through `lib/supabase/notes-repository.ts`; otherwise the app stays on the local store.

## Backend setup

The whole backend is in `supabase/migrations/0001_init.sql`: the five tables, indexes, the `updated_at` and `handle_new_user` triggers, Row Level Security policies, share-link RPCs, realtime publication and the `note-images` storage bucket.

```bash
# linked Supabase project
pnpm dlx supabase link --project-ref <ref>
pnpm dlx supabase db push

# or against any Postgres database
psql "$DATABASE_URL" -f supabase/migrations/0001_init.sql
```

The client contract Max codes against is `lib/supabase/notes-repository.ts` (`createNotesRepository(client)` + `joinNotePresence(...)`): notes CRUD and checklist toggles, categories, collaborators with roles, share links by token, image uploads and realtime subscriptions. It maps rows onto the exact `Note` / `Category` / `Collaborator` shapes in `lib/types.ts`, so the screens don't change when the local store is swapped for Supabase. Details and RLS table are in `supabase/README.md`.

## Design

High-contrast dark dashboard (`#0A0A0A`) paired with a warm cream editor (`#F5EED8`), pastel note cards, and a bright marker highlight (`#FDE047`). Exact tokens are in `SPEC.md`.

## License

TBD
