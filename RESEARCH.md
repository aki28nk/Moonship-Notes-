# Moonship Notes — Research Pack

Scope: editor approach, realtime presence, Supabase patterns. Grounded in the current code
(`lib/store.tsx`, `hooks/use-presence.ts`, `lib/supabase/notes-repository.ts`,
`supabase/migrations/0001_init.sql`) as of the backend swap. Priority is the v1 gap list, not theory.

## TL;DR

1. Presence is realtime; **note content is not**. Two collaborators see each other's cursors but never
   each other's edits, and the debounced push is whole-note last-write-wins, so concurrent edits
   silently clobber. This is the one issue that affects "ready" for a *collaborative* app.
2. The local-first layer has a few sharp edges (debounce starvation, retry duplication, stale cache).
3. The schema/RLS foundation is solid; the remaining work is client sync behavior, not SQL.
4. Editor: keep the block model for v1. Selection mode can ride the browser Selection API; true
   multi-user text editing needs a CRDT (Yjs) and is a v2 decision.

## 1. Sync & concurrency (highest risk)

- **Whole-note LWW.** `store.tsx` diffs a note with `JSON.stringify(previous) !== JSON.stringify(note)`
  and pushes the full `content` array. Any two overlapping writers (two tabs, two collaborators, a
  checklist toggle racing a text edit) resolve by "last update wins" with no merge. Checklist toggles
  are especially exposed: toggling one item rewrites the whole note.
  - v1 mitigation (cheap): optimistic concurrency in `updateNote` - `update ... where id = ? and updated_at = ?`
    and on 0 rows, refetch + merge. Or per-block rows / jsonb merge of a single block.
  - v2: CRDT (Yjs) on the block content.
- **No inbound content subscription.** `connectRemote` loads notes once; `subscribeToNote` exists in
  the repository but the store never consumes note changes. A second device's edits never arrive until
  reload. Realtime presence without content sync reads as broken collaboration.
- **Debounce starvation.** The push effect clears its 450 ms timer on every `notes` change, so
  continuous typing can postpone the push indefinitely. Add a max wait (e.g. flush at 2 s) or flush on
  editor blur / route change / `visibilitychange`.
- **Retry duplication.** `lastSyncedNotes` is only updated after the whole loop succeeds. If a create
  succeeds and a later note fails, the retry calls `createNote` again with the same client id ->
  primary-key conflict, and the sync stays stuck. Update the synced map per successful operation, or
  make create an upsert (`on conflict do nothing/update`).
- **Category delete is safe.** `notes.category_id` is `on delete set null`, so deleting the category
  first and nulling notes afterwards cannot violate the FK (the note update is just redundant).

## 2. Local cache

- The `localStorage` persist effect is duplicated (same effect twice in `store.tsx`); keep one.
- `notes-app:v1` is not namespaced by user. If a different account signs in on the same device and the
  cloud load fails, the previous user's notes stay visible in local mode. Namespace the key by user id
  or clear it on sign-out.
- Cloud notes are cached in the same payload as demo notes; after the first cloud load the "demo"
  state is really the last remote snapshot. Fine for offline-first, but don't seed it with mock data
  when a session exists.

## 3. Presence

- `usePresence` setup is correctly guarded (`cancelled`, one session) and leaves the channel on
  unmount. Keep the `noteId`-only dependency; `trackBlock` handles block changes.
- Local mode cycles mock people every 4.2 s - good for demos, but make it clearly mock (it's already
  filtered out as soon as a real session connects).
- Presence channel topic must be per-note (it is via `joinNotePresence(client, noteId, ...)`); never
  put presence payloads with PII beyond name/avatar/block id.
- Supabase presence is ephemeral: don't persist it, and re-track on reconnect (`onAuthStateChange`
  already re-runs setup).

## 4. Supabase

- RLS coverage on all 5 tables + private `note-images` bucket with per-note folder policies is the
  right shape; token RPCs keep share links from being enumerable via select. Good.
- Anonymous sign-ins must be enabled in the project (Authentication > Providers) or the bootstrap in
  `connectRemote` fails silently to local mode. Document the exact dashboard steps in README (already
  noted) and surface `syncMode` in the UI so QA can tell which mode they're testing.
- For realtime: notes only need to be in the `supabase_realtime` publication if content sync is added;
  presence does not require it.
- Realtime authorization: the channel should be private if you rely on RLS; public channels accept
  anyone with the anon key. Check `joinNotePresence` config when content sync lands.
- Storage uploads: keep the object path `noteId/...` (policy depends on it) and cap file size in the
  bucket settings.

## 5. Editor approach

- Current custom block model (paragraph / checklist / image / freehand SVG) is the right v1 call:
  full control over the cream-sheet look, no ProseMirror schema fight.
- Selection mode: use the native Selection/Range API for the highlight + blurred veil; cut/copy can
  use `document.execCommand` fallbacks or clipboard API for copy. Duplicate/cut operate on blocks.
- Inline formatting (Aa, color, align, 14/16/18) maps cleanly to per-block attributes - keep it that
  way rather than rich inline marks until a real text engine exists.
- If collaborative text editing becomes a v2 goal, the migration path is Tiptap/ProseMirror + Yjs
  (`y-prosemirror`) with Supabase Realtime as the transport; don't hand-roll OT.

## 6. QA angles (for Edith)

- Two tabs, same note: edit in A, toggle a checklist in B -> expect clobber (document as known v1 limit
  or fix with optimistic concurrency first).
- Kill the network mid-sync -> next change should retry without duplicate-key errors.
- Sign out / sign in as another user -> no stale notes from the previous user.
- Long typing burst -> verify the push still happens within a bounded time.
- Share sheet: collaborators/share links are UI-only right now - don't pass them as "working" until
  wired to the repository.
