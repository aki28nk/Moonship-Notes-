# Moonship Notes v1.0.0

First public release of Moonship Notes.

## Highlights

- **Bento dashboard** - notes and collections in a 2-column grid, filter pills with counts, favourites, inline checklist toggles, search-friendly layout.
- **Collaborative editor** - mixed blocks: paragraphs, checklists, images and freehand SVG drawings; warm cream sheet; share sheet with collaborator roles.
- **Selection & formatting mode** - marker highlight, floating cut/copy/duplicate toolbar, dark format bar (font, colour, align, size).
- **Supabase backend** - profiles, categories, notes, collaborators and share links with Row Level Security, storage policies for note images, and realtime presence + live note sync.
- **PWA-ready** - installable to the home screen (manifest + service worker).

## Tech

Next.js (App Router) · TypeScript · Tailwind CSS · Framer Motion · Supabase.

## Install

Web / PWA: open the app in your browser and choose "Add to Home Screen".

## Known limitations

- Real-time collaboration and sharing require a configured Supabase project (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`) and the migration applied.
- Voice-to-note currently captures text transcription input; audio storage is on the roadmap.
