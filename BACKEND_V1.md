# Backend sketch — Moonship Notes v1

Scope (Friday): local note CRUD (title, body, tags), search, delete-then-undo,
offline-first. Sync is a later phase, but the schema should not need a
migration when it arrives.

## Schema (local SQLite)

```sql
CREATE TABLE notes (
  id           TEXT PRIMARY KEY,          -- uuid, client-generated
  title        TEXT NOT NULL DEFAULT '',
  content_json TEXT NOT NULL DEFAULT '[]',-- blocks, same shape as lib/types.ts
  note_type    TEXT NOT NULL DEFAULT 'text',
  category_id  TEXT,                     -- kept from the existing Note type
  color_theme  TEXT,
  is_favorite  INTEGER NOT NULL DEFAULT 0,
  is_pinned    INTEGER NOT NULL DEFAULT 0,
  created_at   TEXT NOT NULL,             -- ISO-8601
  updated_at   TEXT NOT NULL,
  deleted_at   TEXT,                     -- soft delete; NULL = live
  rev          INTEGER NOT NULL DEFAULT 1,-- bumped on every write
  device_id    TEXT NOT NULL             -- who wrote last (for sync later)
);

CREATE INDEX notes_live_order ON notes (deleted_at, is_pinned DESC, updated_at DESC);

CREATE TABLE tags (
  id   TEXT PRIMARY KEY,
  name TEXT NOT NULL COLLATE NOCASE UNIQUE
);

CREATE TABLE note_tags (
  note_id TEXT NOT NULL REFERENCES notes(id) ON DELETE CASCADE,
  tag_id  TEXT NOT NULL REFERENCES tags(id)  ON DELETE CASCADE,
  PRIMARY KEY (note_id, tag_id)
);

-- Search: FTS5, external content, so it never stores a second copy.
CREATE VIRTUAL TABLE notes_fts USING fts5(
  title, content_text, content='notes', content_rowid='rowid', tokenize='unicode61'
);
-- keep in sync with triggers on INSERT/UPDATE/DELETE of notes.
```

Notes

- `deleted_at` and `rev`/`device_id` are added to the existing `Note` shape in
  `lib/types.ts`.
- Delete sets `deleted_at` only and leaves `updated_at` untouched. That is what
  makes undo restore the same id, tags and list position exactly.
- A note is "live" iff `deleted_at IS NULL`. Every list, count, tag count and
  search joins on that.
- Purge soft-deleted rows after a retention window (30 days) by a startup sweep.

## API (repository contract, mirrors `NotesRepository`)

```ts
listNotes(opts?: { query?: string; tag?: string; categoryId?: string;
                   limit?: number; offset?: number }): Promise<{ items: Note[]; total: number }>
getNote(id: string): Promise<Note | null>          // null when deleted
createNote(input?: CreateNoteInput): Promise<Note>
updateNote(id, patch: Partial<Note>, opts?: { expectedRev?: number }): Promise<Note>
deleteNote(id: string): Promise<{ deletedAt: string }>   // idempotent, soft
restoreNote(id: string): Promise<Note>                   // idempotent; throws if purged
purgeNote(id: string): Promise<void>
listTags(): Promise<Array<{ name: string; count: number }>>  // live notes only
setNoteTags(id: string, names: string[]): Promise<Note>
```

Errors

- `NoteConflictError` (409) when `expectedRev` does not match.
- `NoteDeletedError` (410) when the target note is soft-deleted.
- `NotePurgedError` (410, code `NOTE_PURGED`) when `restoreNote` targets a row
  that no longer exists (purged or never synced). Restore never resurrects a
  purged note; the UI swaps the snackbar for "Note no longer recoverable".

Undo semantics (client side)

- LIFO stack of deleted note ids: each delete pushes and resets the 5 s timer;
  the snackbar shows the most recent one and Undo pops it. Nothing is silently
  dropped.
- 5 s window, one timer for the stack.
- Undo after the timer but before the dismissal animation ends still calls
  `restoreNote`; success or `NotePurgedError` decides what the user sees.

Search

- `listNotes({ query })` builds an FTS5 MATCH by quoting each term:
  `"term1" AND "term2"`. Quoting makes `AND`, `OR`, `NEAR`, `*`, `"` and other
  special characters harmless instead of syntax errors.
- Empty result state is the UI's job ("no notes match").

## Open questions

1. **Delete-then-edit, is it reachable client-side?** Yes. The optimistic hide
   removes the note from lists, but an editor screen already open on that note
   can still save (and so can a stale list view). v1 rule: `updateNote` on a
   soft-deleted note throws `NoteDeletedError`; the UI shows "this note was
   deleted" with an Undo/Restore action. No merge path in v1.
2. **Sync policy (LWW vs merge).** Do not bake whole-note LWW in. The `rev`
   and `device_id` columns keep the door open; when sync lands, tags can merge
   by set-union and title/body can use per-field LWW before reaching for a
   CRDT. Whole-note LWW silently drops concurrent edits and should be written
   down as a choice, not a default.
