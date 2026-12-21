import { mkdirSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

/**
 * Single SQLite connection for the self-hosted backend.
 *
 * The schema mirrors supabase/migrations/0001_init.sql (profiles, categories,
 * notes, note_collaborators, share_links) so the same data model works on a
 * Supabase project or on this server. Row-level security is enforced in the
 * API layer instead of Postgres policies - see lib/server/access.ts.
 */
const DATA_DIR = process.env.MOONSHIP_DATA_DIR ?? path.join(process.cwd(), "data");
export const UPLOAD_DIR = path.join(DATA_DIR, "uploads");
const DB_PATH = process.env.MOONSHIP_DB_PATH ?? path.join(DATA_DIR, "moonship.db");

const SCHEMA = `
create table if not exists profiles (
  id text primary key,
  email text not null unique,
  password_hash text not null,
  full_name text not null,
  username text unique,
  avatar_url text,
  created_at text not null
);

create table if not exists sessions (
  token_hash text primary key,
  user_id text not null references profiles(id) on delete cascade,
  expires_at text not null,
  created_at text not null
);

create table if not exists categories (
  id text primary key,
  user_id text not null references profiles(id) on delete cascade,
  name text not null,
  slug text not null,
  emoji text default '📝',
  color_hex text default '#F5EED8',
  is_ai_generated integer default 0,
  created_at text not null,
  unique(user_id, slug)
);

create table if not exists notes (
  id text primary key,
  owner_id text not null references profiles(id) on delete cascade,
  parent_collection_id text references notes(id) on delete set null,
  category_id text references categories(id) on delete set null,
  title text not null default 'Untitled Note',
  note_type text check (note_type in ('text', 'checklist', 'image', 'collection', 'voice')) default 'text',
  content_json text not null default '[]',
  drawings_svg text default '[]',
  cover_image_url text,
  color_theme text default '#F5EED8',
  emoji_badge text,
  is_favorite integer default 0,
  is_pinned integer default 0,
  ai_summary text,
  ai_confidence real,
  deleted_at text,
  created_at text not null,
  updated_at text not null
);

create table if not exists note_collaborators (
  id text primary key,
  note_id text not null references notes(id) on delete cascade,
  user_id text not null references profiles(id) on delete cascade,
  role text check (role in ('viewer', 'editor')) default 'editor',
  invited_by text references profiles(id),
  created_at text not null,
  unique(note_id, user_id)
);

create table if not exists share_links (
  id text primary key,
  note_id text not null references notes(id) on delete cascade,
  token text unique not null,
  role text check (role in ('viewer', 'editor')) default 'viewer',
  expires_at text,
  created_at text not null
);

create index if not exists notes_owner_idx on notes(owner_id, updated_at desc);
create index if not exists notes_parent_idx on notes(parent_collection_id);
create index if not exists notes_category_idx on notes(category_id);
create index if not exists collaborators_user_idx on note_collaborators(user_id);
create index if not exists collaborators_note_idx on note_collaborators(note_id);
create index if not exists share_links_note_idx on share_links(note_id);
create index if not exists sessions_user_idx on sessions(user_id);
`;

type DbGlobal = typeof globalThis & { __moonshipDb?: DatabaseSync };

export function getDb(): DatabaseSync {
  const holder = globalThis as DbGlobal;
  if (holder.__moonshipDb) return holder.__moonshipDb;

  mkdirSync(DATA_DIR, { recursive: true });
  mkdirSync(UPLOAD_DIR, { recursive: true });

  const db = new DatabaseSync(DB_PATH);
  db.exec("pragma journal_mode = wal;");
  db.exec("pragma foreign_keys = on;");
  db.exec("pragma busy_timeout = 5000;");
  db.exec(SCHEMA);

  holder.__moonshipDb = db;
  return db;
}

/** Test/seed helper: forget the cached connection (the file stays on disk). */
export function closeDb(): void {
  const holder = globalThis as DbGlobal;
  holder.__moonshipDb?.close();
  holder.__moonshipDb = undefined;
}
