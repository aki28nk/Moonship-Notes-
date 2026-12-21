-- Moonship Notes - initial schema, RLS, triggers and storage
-- Apply with: pnpm dlx supabase db push  (or psql "$DATABASE_URL" -f supabase/migrations/0001_init.sql)
-- See supabase/README.md for details.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- 1. Profiles (synced with auth.users)
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid references auth.users on delete cascade primary key,
  email text unique not null,
  full_name text not null,
  username text unique,
  avatar_url text,
  created_at timestamptz default now()
);

-- ---------------------------------------------------------------------------
-- 2. Categories (default + AI generated, per user)
-- ---------------------------------------------------------------------------
create table if not exists public.categories (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  name text not null,
  slug text not null,
  emoji text default '📝',
  color_hex text default '#F5EED8',
  is_ai_generated boolean default false,
  created_at timestamptz default now(),
  unique (user_id, slug)
);

-- ---------------------------------------------------------------------------
-- 3. Notes
-- ---------------------------------------------------------------------------
create table if not exists public.notes (
  id uuid default gen_random_uuid() primary key,
  owner_id uuid references public.profiles(id) on delete cascade not null,
  parent_collection_id uuid references public.notes(id) on delete set null,
  category_id uuid references public.categories(id) on delete set null,
  title text not null default 'Untitled Note',
  note_type text check (note_type in ('text', 'checklist', 'image', 'collection', 'voice')) default 'text',
  content_json jsonb not null default '[]'::jsonb, -- Block[] from lib/types.ts
  drawings_svg jsonb default '[]'::jsonb, -- flat array of Stroke objects (kept in sync with drawing blocks)
  cover_image_url text,
  color_theme text default '#F5EED8',
  emoji_badge text,
  is_favorite boolean default false,
  is_pinned boolean default false,
  ai_summary text,
  ai_confidence numeric(3,2),
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- ---------------------------------------------------------------------------
-- 4. Collaborators
-- ---------------------------------------------------------------------------
create table if not exists public.note_collaborators (
  id uuid default gen_random_uuid() primary key,
  note_id uuid references public.notes(id) on delete cascade not null,
  user_id uuid references public.profiles(id) on delete cascade not null,
  role text check (role in ('viewer', 'editor')) default 'editor',
  invited_by uuid references public.profiles(id),
  created_at timestamptz default now(),
  unique (note_id, user_id)
);

-- ---------------------------------------------------------------------------
-- 5. Share links (public/invite token access)
-- ---------------------------------------------------------------------------
create table if not exists public.share_links (
  id uuid default gen_random_uuid() primary key,
  note_id uuid references public.notes(id) on delete cascade not null,
  token text unique not null,
  role text check (role in ('viewer', 'editor')) default 'viewer',
  expires_at timestamptz,
  created_at timestamptz default now()
);

-- ---------------------------------------------------------------------------
-- Indexes
-- ---------------------------------------------------------------------------
create index if not exists categories_user_id_idx on public.categories (user_id);
create index if not exists notes_owner_id_idx on public.notes (owner_id);
create index if not exists notes_category_id_idx on public.notes (category_id);
create index if not exists notes_parent_collection_id_idx on public.notes (parent_collection_id);
create index if not exists notes_updated_at_idx on public.notes (updated_at desc);
create index if not exists note_collaborators_note_id_idx on public.note_collaborators (note_id);
create index if not exists note_collaborators_user_id_idx on public.note_collaborators (user_id);
create index if not exists share_links_note_id_idx on public.share_links (note_id);
-- share_links.token already has a unique index

-- ---------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------
drop trigger if exists notes_set_updated_at on public.notes;
create trigger notes_set_updated_at
  before update on public.notes
  for each row execute function public.set_updated_at();

-- New auth user -> profile + a starter set of categories
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, username, avatar_url)
  values (
    new.id,
    coalesce(new.email, new.id::text || '@local'),
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', split_part(coalesce(new.email, 'user'), '@', 1)),
    new.raw_user_meta_data ->> 'username',
    new.raw_user_meta_data ->> 'avatar_url'
  )
  on conflict (id) do nothing;

  insert into public.categories (user_id, name, slug, emoji, color_hex, is_ai_generated)
  values
    (new.id, 'Ideas', 'ideas', '💡', '#F8D856', false),
    (new.id, 'Lectures', 'lectures', '🎓', '#F5EED8', false),
    (new.id, 'Design', 'design', '🎨', '#E67550', false),
    (new.id, 'Personal', 'personal', '🌿', '#B8E068', false)
  on conflict (user_id, slug) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- RLS helper functions (security definer avoids policy recursion)
-- ---------------------------------------------------------------------------
create or replace function public.owns_note(target_note_id uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.notes n
    where n.id = target_note_id and n.owner_id = auth.uid()
  );
$$;

create or replace function public.has_note_access(target_note_id uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select public.owns_note(target_note_id)
      or exists (
        select 1 from public.note_collaborators c
        where c.note_id = target_note_id and c.user_id = auth.uid()
      );
$$;

create or replace function public.can_edit_note(target_note_id uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select public.owns_note(target_note_id)
      or exists (
        select 1 from public.note_collaborators c
        where c.note_id = target_note_id and c.user_id = auth.uid() and c.role = 'editor'
      );
$$;

-- File path convention for the storage bucket: <note_id>/<filename>
create or replace function public.note_id_from_path(object_name text)
returns uuid
language plpgsql immutable
as $$
begin
  return ((storage.foldername(object_name))[1])::uuid;
exception when others then
  return null;
end;
$$;

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.notes enable row level security;
alter table public.note_collaborators enable row level security;
alter table public.share_links enable row level security;

-- profiles: signed-in users can read profiles (avatars, shared-to list), own row write
drop policy if exists "Profiles are readable by signed-in users" on public.profiles;
create policy "Profiles are readable by signed-in users"
  on public.profiles for select to authenticated using (true);

drop policy if exists "Users insert their own profile" on public.profiles;
create policy "Users insert their own profile"
  on public.profiles for insert to authenticated with check (id = auth.uid());

drop policy if exists "Users update their own profile" on public.profiles;
create policy "Users update their own profile"
  on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- categories: strictly per user
drop policy if exists "Users manage their own categories" on public.categories;
create policy "Users manage their own categories"
  on public.categories for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- notes: owner full access
drop policy if exists "Owners manage their notes" on public.notes;
create policy "Owners manage their notes"
  on public.notes for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

-- notes: collaborators can read what they are on (viewer + editor)
drop policy if exists "Collaborators read shared notes" on public.notes;
create policy "Collaborators read shared notes"
  on public.notes for select to authenticated using (public.has_note_access(id));

-- notes: editors can update shared notes (viewers cannot)
drop policy if exists "Editors update shared notes" on public.notes;
create policy "Editors update shared notes"
  on public.notes for update to authenticated
  using (public.can_edit_note(id)) with check (public.can_edit_note(id));

-- note_collaborators: note owner manages the list
drop policy if exists "Note owners manage collaborators" on public.note_collaborators;
create policy "Note owners manage collaborators"
  on public.note_collaborators for all to authenticated
  using (public.owns_note(note_id)) with check (public.owns_note(note_id));

-- note_collaborators: members can see who else is on the note (avatar stack)
drop policy if exists "Collaborators read co-members" on public.note_collaborators;
create policy "Collaborators read co-members"
  on public.note_collaborators for select to authenticated using (public.has_note_access(note_id));

-- share_links: only the note owner sees and manages tokens.
-- Public access goes through the security definer RPCs below, never by selecting the table.
drop policy if exists "Note owners manage share links" on public.share_links;
create policy "Note owners manage share links"
  on public.share_links for all to authenticated
  using (public.owns_note(note_id)) with check (public.owns_note(note_id));

-- ---------------------------------------------------------------------------
-- Share-link resolution (token access for anon + authenticated)
-- ---------------------------------------------------------------------------
create or replace function public.resolve_share_link(share_token text)
returns table (note_id uuid, role text, expires_at timestamptz)
language sql stable security definer set search_path = public
as $$
  select s.note_id, s.role, s.expires_at
  from public.share_links s
  where s.token = share_token
    and (s.expires_at is null or s.expires_at > now());
$$;

create or replace function public.get_shared_note(share_token text)
returns setof public.notes
language sql stable security definer set search_path = public
as $$
  select n.*
  from public.notes n
  join public.share_links s on s.note_id = n.id
  where s.token = share_token
    and (s.expires_at is null or s.expires_at > now());
$$;

grant execute on function public.resolve_share_link(text) to anon, authenticated;
grant execute on function public.get_shared_note(text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Realtime: stream note and collaborator changes to subscribed clients
-- ---------------------------------------------------------------------------
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    begin
      alter publication supabase_realtime add table public.notes;
    exception when duplicate_object then null;
    end;
    begin
      alter publication supabase_realtime add table public.note_collaborators;
    exception when duplicate_object then null;
    end;
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- Storage: note images, one folder per note id
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('note-images', 'note-images', false)
on conflict (id) do nothing;

drop policy if exists "Note members read images" on storage.objects;
create policy "Note members read images"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'note-images'
    and public.has_note_access(public.note_id_from_path(name))
  );

drop policy if exists "Note editors upload images" on storage.objects;
create policy "Note editors upload images"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'note-images'
    and public.can_edit_note(public.note_id_from_path(name))
  );

drop policy if exists "Note editors update images" on storage.objects;
create policy "Note editors update images"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'note-images'
    and public.can_edit_note(public.note_id_from_path(name))
  );

drop policy if exists "Note editors delete images" on storage.objects;
create policy "Note editors delete images"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'note-images'
    and public.can_edit_note(public.note_id_from_path(name))
  );
