/**
 * Supabase implementation of the typed store contract used by lib/store.tsx.
 *
 * Max swaps the provider internals to this repository without touching the
 * screens: the method names and the Note/Category/Collaborator shapes mirror
 * the local store and lib/types.ts.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  Block,
  Category,
  Collaborator,
  CollaboratorRole,
  Note,
  NoteType,
  Presence,
  Profile,
  Stroke,
} from "../types";
import { slugify, uid } from "../utils";
import type { Database, Json, NoteRow, ProfileRow, ShareLinkRow } from "./database.types";

export type NotesClient = SupabaseClient<Database>;
type NoteUpdate = Database["public"]["Tables"]["notes"]["Update"];
type CategoryInsert = Database["public"]["Tables"]["categories"]["Insert"];

export interface CreateNoteInput {
  /** Optional client-generated uuid so optimistic local notes keep their id remotely. */
  id?: string;
  title?: string;
  noteType?: NoteType;
  colorTheme?: string;
  categoryId?: string | null;
  parentCollectionId?: string | null;
  emojiBadge?: string | null;
}

export interface ShareLink {
  id: string;
  note_id: string;
  token: string;
  role: CollaboratorRole;
  expires_at: string | null;
  created_at: string;
}

export type NoteChangeEvent = "INSERT" | "UPDATE" | "DELETE";

/** Thrown when an optimistic update loses: the note changed elsewhere since it was loaded. */
export class NoteConflictError extends Error {
  noteId: string;

  constructor(noteId: string) {
    super("Note changed somewhere else - reload before saving");
    this.name = "NoteConflictError";
    this.noteId = noteId;
  }
}

export interface NotesRepository {
  // notes
  listNotes(): Promise<Note[]>;
  getNote(id: string): Promise<Note | null>;
  createNote(input?: CreateNoteInput): Promise<Note>;
  updateNote(id: string, patch: Partial<Note>, options?: { expectedUpdatedAt?: string }): Promise<Note>;
  deleteNote(id: string): Promise<void>;
  toggleChecklistItem(noteId: string, blockId: string, itemId: string): Promise<Note>;
  addChecklistItem(noteId: string, blockId: string, text: string): Promise<Note>;
  // categories
  listCategories(): Promise<Category[]>;
  createCategory(name: string, emoji?: string, id?: string): Promise<Category>;
  deleteCategory(id: string): Promise<void>;
  // collaborators
  listCollaborators(noteId: string): Promise<Collaborator[]>;
  addCollaborator(noteId: string, email: string, role?: CollaboratorRole): Promise<Collaborator>;
  updateCollaboratorRole(id: string, role: CollaboratorRole): Promise<void>;
  removeCollaborator(id: string): Promise<void>;
  // share links
  listShareLinks(noteId: string): Promise<ShareLink[]>;
  createShareLink(noteId: string, role?: CollaboratorRole, expiresAt?: string | null): Promise<ShareLink>;
  deleteShareLink(id: string): Promise<void>;
  resolveShareLink(token: string): Promise<{ note: Note; role: CollaboratorRole } | null>;
  // images
  uploadNoteImage(noteId: string, file: File): Promise<string>;
  // realtime
  subscribeToNote(noteId: string, onChange: (note: Note | null, event: NoteChangeEvent) => void): () => void;
}

const asBlocks = (value: Json): Block[] => (Array.isArray(value) ? (value as unknown as Block[]) : []);

const strokesOf = (blocks: Block[]): Stroke[] =>
  blocks.reduce<Stroke[]>((all, block) => (block.kind === "drawing" ? all.concat(block.strokes) : all), []);

export function noteFromRow(row: NoteRow): Note {
  const fallbackDate = new Date(0).toISOString();
  return {
    id: row.id,
    owner_id: row.owner_id,
    parent_collection_id: row.parent_collection_id,
    category_id: row.category_id,
    title: row.title,
    note_type: (row.note_type ?? "text") as NoteType,
    content: asBlocks(row.content_json),
    cover_image_url: row.cover_image_url,
    color_theme: row.color_theme ?? "#F5EED8",
    emoji_badge: row.emoji_badge,
    is_favorite: row.is_favorite ?? false,
    is_pinned: row.is_pinned ?? false,
    ai_summary: row.ai_summary,
    ai_confidence: row.ai_confidence,
    created_at: row.created_at ?? fallbackDate,
    updated_at: row.updated_at ?? fallbackDate,
  };
}

export function notePatchToRow(patch: Partial<Note>): NoteUpdate {
  const row: NoteUpdate = {};
  if (patch.title !== undefined) row.title = patch.title;
  if (patch.note_type !== undefined) row.note_type = patch.note_type;
  if (patch.content !== undefined) {
    row.content_json = patch.content as unknown as Json;
    row.drawings_svg = strokesOf(patch.content) as unknown as Json;
  }
  if (patch.category_id !== undefined) row.category_id = patch.category_id;
  if (patch.parent_collection_id !== undefined) row.parent_collection_id = patch.parent_collection_id;
  if (patch.cover_image_url !== undefined) row.cover_image_url = patch.cover_image_url;
  if (patch.color_theme !== undefined) row.color_theme = patch.color_theme;
  if (patch.emoji_badge !== undefined) row.emoji_badge = patch.emoji_badge;
  if (patch.is_favorite !== undefined) row.is_favorite = patch.is_favorite;
  if (patch.is_pinned !== undefined) row.is_pinned = patch.is_pinned;
  if (patch.ai_summary !== undefined) row.ai_summary = patch.ai_summary;
  if (patch.ai_confidence !== undefined) row.ai_confidence = patch.ai_confidence;
  return row;
}

const categoryFromRow = (row: Database["public"]["Tables"]["categories"]["Row"]): Category => ({
  id: row.id,
  user_id: row.user_id,
  name: row.name,
  slug: row.slug,
  emoji: row.emoji ?? "📝",
  color_hex: row.color_hex ?? "#F5EED8",
  is_ai_generated: row.is_ai_generated ?? false,
  created_at: row.created_at ?? new Date(0).toISOString(),
});

const profileFromRow = (row: ProfileRow): Profile => ({
  id: row.id,
  email: row.email,
  full_name: row.full_name,
  username: row.username,
  avatar_url: row.avatar_url,
  created_at: row.created_at ?? new Date(0).toISOString(),
});

const shareLinkFromRow = (row: ShareLinkRow): ShareLink => ({
  id: row.id,
  note_id: row.note_id,
  token: row.token,
  role: (row.role ?? "viewer") as CollaboratorRole,
  expires_at: row.expires_at,
  created_at: row.created_at ?? new Date(0).toISOString(),
});

async function currentUserId(client: NotesClient): Promise<string> {
  const { data, error } = await client.auth.getUser();
  if (error || !data.user) throw new Error("Not signed in");
  return data.user.id;
}

const randomToken = (): string =>
  globalThis.crypto?.randomUUID?.().replace(/-/g, "") ??
  `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`;

export function createNotesRepository(client: NotesClient): NotesRepository {
  const repository: NotesRepository = {
    // ---- notes -----------------------------------------------------------
    async listNotes() {
      const { data, error } = await client
        .from("notes")
        .select("*")
        .order("is_pinned", { ascending: false })
        .order("updated_at", { ascending: false });
      if (error) throw error;
      return (data ?? []).map(noteFromRow);
    },

    async getNote(id) {
      const { data, error } = await client.from("notes").select("*").eq("id", id).maybeSingle();
      if (error) throw error;
      return data ? noteFromRow(data) : null;
    },

    async createNote(input = {}) {
      const ownerId = await currentUserId(client);
      const content: Block[] = [{ id: uid("block"), kind: "paragraph", text: "" }];
      const { data, error } = await client
        .from("notes")
        .insert({
          ...(input.id ? { id: input.id } : {}),
          owner_id: ownerId,
          title: input.title ?? "Untitled Note",
          note_type: input.noteType ?? "text",
          color_theme: input.colorTheme ?? "#F5EED8",
          category_id: input.categoryId ?? null,
          parent_collection_id: input.parentCollectionId ?? null,
          emoji_badge: input.emojiBadge ?? null,
          content_json: content as unknown as Json,
          drawings_svg: [] as unknown as Json,
        })
        .select()
        .single();
      if (error) throw error;
      return noteFromRow(data);
    },

    async updateNote(id, patch, options = {}) {
      let query = client.from("notes").update(notePatchToRow(patch)).eq("id", id);
      if (options.expectedUpdatedAt) query = query.eq("updated_at", options.expectedUpdatedAt);
      const { data, error } = await query.select().maybeSingle();
      if (error) throw error;
      if (!data) throw new NoteConflictError(id);
      return noteFromRow(data);
    },

    async deleteNote(id) {
      const { error } = await client.from("notes").delete().eq("id", id);
      if (error) throw error;
    },

    async toggleChecklistItem(noteId, blockId, itemId) {
      const note = await repository.getNote(noteId);
      if (!note) throw new Error("Note not found");
      const content = note.content.map((block) => {
        if (block.id !== blockId || block.kind !== "checklist") return block;
        return {
          ...block,
          items: block.items.map((item) => (item.id === itemId ? { ...item, done: !item.done } : item)),
        };
      });
      return repository.updateNote(noteId, { content });
    },

    async addChecklistItem(noteId, blockId, text) {
      const note = await repository.getNote(noteId);
      if (!note) throw new Error("Note not found");
      const content = note.content.map((block) => {
        if (block.id !== blockId || block.kind !== "checklist") return block;
        return { ...block, items: [...block.items, { id: uid("item"), text, done: false }] };
      });
      return repository.updateNote(noteId, { content });
    },

    // ---- categories ------------------------------------------------------
    async listCategories() {
      const { data, error } = await client.from("categories").select("*").order("created_at");
      if (error) throw error;
      return (data ?? []).map(categoryFromRow);
    },

    async createCategory(name, emoji = "📝", id?: string) {
      const userId = await currentUserId(client);
      const insert: CategoryInsert = {
        user_id: userId,
        name,
        slug: slugify(name),
        emoji,
        ...(id ? { id } : {}),
      };
      const { data, error } = await client.from("categories").insert(insert).select().single();
      if (error) throw error;
      return categoryFromRow(data);
    },

    async deleteCategory(id) {
      const { error } = await client.from("categories").delete().eq("id", id);
      if (error) throw error;
    },

    // ---- collaborators ---------------------------------------------------
    async listCollaborators(noteId) {
      const { data, error } = await client
        .from("note_collaborators")
        .select("*")
        .eq("note_id", noteId)
        .order("created_at");
      if (error) throw error;
      const rows = data ?? [];
      const userIds = rows.map((row) => row.user_id);
      if (userIds.length === 0) return [];
      const { data: profiles, error: profileError } = await client
        .from("profiles")
        .select("*")
        .in("id", userIds);
      if (profileError) throw profileError;
      const byId = new Map((profiles ?? []).map((profile) => [profile.id, profileFromRow(profile)]));
      return rows.map((row) => ({
        id: row.id,
        note_id: row.note_id,
        user_id: row.user_id,
        role: (row.role ?? "editor") as CollaboratorRole,
        invited_by: row.invited_by,
        created_at: row.created_at ?? new Date(0).toISOString(),
        profile:
          byId.get(row.user_id) ??
          ({ id: row.user_id, email: "", full_name: "Unknown", username: null, avatar_url: null, created_at: "" } as Profile),
      }));
    },

    async addCollaborator(noteId, email, role = "editor") {
      const invitedBy = await currentUserId(client);
      const { data: profile, error: profileError } = await client
        .from("profiles")
        .select("id")
        .eq("email", email)
        .maybeSingle();
      if (profileError) throw profileError;
      if (!profile) throw new Error("No user with that email");
      const { data, error } = await client
        .from("note_collaborators")
        .insert({ note_id: noteId, user_id: profile.id, role, invited_by: invitedBy })
        .select()
        .single();
      if (error) throw error;
      const collaborators = await repository.listCollaborators(noteId);
      const added = collaborators.find((collaborator) => collaborator.id === data.id);
      if (!added) throw new Error("Collaborator was not added");
      return added;
    },

    async updateCollaboratorRole(id, role) {
      const { error } = await client.from("note_collaborators").update({ role }).eq("id", id);
      if (error) throw error;
    },

    async removeCollaborator(id) {
      const { error } = await client.from("note_collaborators").delete().eq("id", id);
      if (error) throw error;
    },

    // ---- share links -----------------------------------------------------
    async listShareLinks(noteId) {
      const { data, error } = await client
        .from("share_links")
        .select("*")
        .eq("note_id", noteId)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []).map(shareLinkFromRow);
    },

    async createShareLink(noteId, role = "viewer", expiresAt = null) {
      const { data, error } = await client
        .from("share_links")
        .insert({ note_id: noteId, token: randomToken(), role, expires_at: expiresAt })
        .select()
        .single();
      if (error) throw error;
      return shareLinkFromRow(data);
    },

    async deleteShareLink(id) {
      const { error } = await client.from("share_links").delete().eq("id", id);
      if (error) throw error;
    },

    async resolveShareLink(token) {
      const { data: resolved, error: resolveError } = await client.rpc("resolve_share_link", {
        share_token: token,
      });
      const link = resolved?.[0];
      if (resolveError || !link) return null;
      const { data: rows, error } = await client.rpc("get_shared_note", { share_token: token });
      const row = rows?.[0];
      if (error || !row) return null;
      return { note: noteFromRow(row), role: link.role as CollaboratorRole };
    },

    // ---- images ----------------------------------------------------------
    async uploadNoteImage(noteId, file) {
      const safeName = file.name.replace(/[^\w.-]+/g, "_");
      const path = `${noteId}/${uid("img")}-${safeName}`;
      const { error } = await client.storage
        .from("note-images")
        .upload(path, file, { contentType: file.type, upsert: false });
      if (error) throw error;
      const { data, error: signError } = await client.storage
        .from("note-images")
        .createSignedUrl(path, 60 * 60 * 24);
      if (signError) throw signError;
      return data.signedUrl;
    },

    // ---- realtime --------------------------------------------------------
    subscribeToNote(noteId, onChange) {
      const channel = client
        .channel(`note:${noteId}`)
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "notes", filter: `id=eq.${noteId}` },
          (payload) => {
            if (payload.eventType === "DELETE") {
              onChange(null, "DELETE");
              return;
            }
            onChange(noteFromRow(payload.new as unknown as NoteRow), payload.eventType as NoteChangeEvent);
          },
        )
        .subscribe();
      return () => {
        void client.removeChannel(channel);
      };
    },
  };

  return repository;
}

// ---- realtime presence (block cursors) -------------------------------------

export interface PresenceSession {
  /** Broadcast which block this user is editing (null = idle). */
  trackBlock(blockId: string | null): Promise<void>;
  leave(): Promise<void>;
}

export function joinNotePresence(
  client: NotesClient,
  noteId: string,
  me: Pick<Profile, "id" | "full_name"> & { avatar_color?: string },
  onSync: (users: Presence[]) => void,
): PresenceSession {
  const channel = client.channel(`presence:note:${noteId}`, {
    config: { presence: { key: me.id } },
  });

  const payload: Presence = {
    user_id: me.id,
    full_name: me.full_name,
    avatar_color: me.avatar_color ?? "#F5EED8",
    block_id: null,
    updated_at: Date.now(),
  };

  let ready = false;

  channel.on("presence", { event: "sync" }, () => {
    const state = channel.presenceState<Presence>();
    const users = Object.values(state).reduce<Presence[]>((all, entries) => all.concat(entries), []);
    onSync(users);
  });

  channel.subscribe((status) => {
    if (status === "SUBSCRIBED") {
      ready = true;
      void channel.track(payload);
    }
  });

  return {
    async trackBlock(blockId) {
      payload.block_id = blockId;
      payload.updated_at = Date.now();
      if (ready) await channel.track(payload);
    },
    async leave() {
      await channel.untrack();
      await client.removeChannel(channel);
    },
  };
}
