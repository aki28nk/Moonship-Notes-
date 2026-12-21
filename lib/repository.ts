import type { Category, Collaborator, CollaboratorRole, Note, NoteType } from "./types";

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

/**
 * The storage contract the UI store codes against. Implemented by the
 * self-hosted REST backend (lib/api/repository.ts) and, optionally, by
 * Supabase (lib/supabase/notes-repository.ts).
 */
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
