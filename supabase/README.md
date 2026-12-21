# Moonship Notes backend

Everything lives in `migrations/0001_init.sql`.

## Apply

```bash
pnpm dlx supabase link --project-ref <ref>   # once
pnpm dlx supabase db push
```

Or against a plain Postgres database:

```bash
psql "$DATABASE_URL" -f supabase/migrations/0001_init.sql
```

Storage and realtime policies assume a Supabase project (the `storage` schema and the `supabase_realtime` publication). On plain Postgres those sections are skipped or fail harmlessly - run it on Supabase.

## What the migration creates

| Table | Purpose | Access |
| --- | --- | --- |
| `profiles` | user profile, synced from `auth.users` | signed-in users read; own row write |
| `categories` | per-user categories (AI or manual) | owner only |
| `notes` | blocks in `content_json`, strokes in `drawings_svg` | owner full; collaborators read; editors update |
| `note_collaborators` | per-note roles (`viewer` / `editor`) | note owner manages; members read |
| `share_links` | token access with optional expiry | note owner only (public access via RPC) |

Also included:

- `notes_set_updated_at` trigger on `notes`.
- `handle_new_user` trigger on `auth.users`: creates the profile and four starter categories.
- `note-images` storage bucket, private, path `<note_id>/<file>` - members read, editors write.
- Realtime publication for `notes` and `note_collaborators`.
- RLS helper functions `owns_note`, `has_note_access`, `can_edit_note` (security definer, so policies don't recurse).

## Share links

`share_links` is never readable by the public. Two security definer RPCs handle token access:

- `resolve_share_link(token)` -> `note_id`, `role`, `expires_at`
- `get_shared_note(token)` -> the note row (read-only viewer access)

Editor access through a token is not enabled in v1; invite the user as a collaborator for write access.

## Exact Supabase setup (cloud mode)

1. Create a project at https://supabase.com/dashboard.
2. **Project Settings -> API**: copy the Project URL and the `anon` public key into `.env.local`:

   ```bash
   NEXT_PUBLIC_SUPABASE_URL=https://<ref>.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon key>
   ```

   `SUPABASE_SERVICE_ROLE_KEY` is only for admin scripts - never ship it to the client.
3. **Authentication -> Providers -> Anonymous sign-ins**: enable it. The app bootstraps an anonymous session while there is no login screen (`lib/supabase/remote.ts`), and falls back to local mode if it can't.
4. **Apply the migration**: either paste `migrations/0001_init.sql` into the SQL Editor (easiest), or `pnpm dlx supabase link --project-ref <ref>` then `pnpm dlx supabase db push`.
5. Nothing else: the migration creates the `note-images` bucket and its policies, and adds `notes` / `note_collaborators` to the realtime publication.
6. Verify: open the app with the keys set, create a note, then in the SQL Editor check `select count(*) from notes;`. For collaboration, use two browser profiles (anonymous sessions are separate users) or invite a second account's email.

## Share links: what exists and what's missing

Backend (done): `createShareLink(noteId, role, expiresAt)` inserts a token row (owner-only RLS); `resolveShareLink(token)` calls `resolve_share_link` + `get_shared_note` and returns the note plus role for anonymous visitors.

Still to wire (UI): the share sheet generates a local string instead of calling `createShareLink`, and there is no `/share/[token]` route that calls `resolveShareLink`. A minimal version is a server route that reads the token, calls the two RPCs with the anon client and renders a read-only note. Token holders are read-only in v1 (an `editor` token has no write path yet).

## Client contract

`lib/supabase/notes-repository.ts` is the typed API the UI store swaps onto:

```ts
const repo = createNotesRepository(getSupabaseClient()!);
const notes = await repo.listNotes();
await repo.toggleChecklistItem(noteId, blockId, itemId);
const presence = joinNotePresence(client, noteId, profile, (users) => setUsers(users));
```

Shapes match `lib/types.ts`; row mapping (`noteFromRow`, `notePatchToRow`) stays in that file.

## Concurrent edits

`updateNote(id, patch, { expectedUpdatedAt })` is a compare-and-set on `notes.updated_at`: if the note changed elsewhere since it was loaded, nothing is written and it throws `NoteConflictError` (the store should reload and retry). Pair it with `subscribeToNote(noteId, onChange)` so remote edits arrive over realtime; presence (`joinNotePresence`) only carries cursors, not content.
