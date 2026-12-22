import {
  NoteConflictError,
  type CreateNoteInput,
  type NoteChangeEvent,
  type NotesRepository,
  type ShareLink,
} from "../repository";
import type { Category, Collaborator, Note } from "../types";
import { uid } from "../utils";

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

/** Small typed fetch wrapper for the self-hosted JSON API. */
export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !(init.body instanceof FormData) && !headers.has("content-type")) {
    headers.set("content-type", "application/json");
  }
  const response = await fetch(path, { credentials: "same-origin", ...init, headers });
  const text = await response.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }
  // The static APK shell has no API server: a 200 that is not JSON (the
  // index.html fallback) must not be treated as a valid payload.
  if (response.ok && text && data === null) {
    throw new ApiError(0, "The server API is not available");
  }
  if (!response.ok) {
    const message =
      data && typeof data === "object" && "error" in data && typeof data.error === "string"
        ? data.error
        : `Request failed (${response.status})`;
    throw new ApiError(response.status, message);
  }
  return data as T;
}

const notePath = (id: string) => `/api/notes/${encodeURIComponent(id)}`;

export function createApiRepository(): NotesRepository {
  const repository: NotesRepository = {
    // ---- notes -----------------------------------------------------------
    async listNotes() {
      const data = await api<{ notes: Note[] }>("/api/notes");
      return data.notes;
    },

    async getNote(id) {
      try {
        const data = await api<{ note: Note }>(notePath(id));
        return data.note;
      } catch (error) {
        if (error instanceof ApiError && error.status === 404) return null;
        throw error;
      }
    },

    async createNote(input: CreateNoteInput = {}) {
      const data = await api<{ note: Note }>("/api/notes", {
        method: "POST",
        body: JSON.stringify(input),
      });
      return data.note;
    },

    async updateNote(id, patch, options = {}) {
      const query = options.expectedUpdatedAt
        ? `?expectedUpdatedAt=${encodeURIComponent(options.expectedUpdatedAt)}`
        : "";
      try {
        const data = await api<{ note: Note }>(`${notePath(id)}${query}`, {
          method: "PATCH",
          body: JSON.stringify(patch),
        });
        return data.note;
      } catch (error) {
        if (error instanceof ApiError && error.status === 409) throw new NoteConflictError(id);
        throw error;
      }
    },

    async deleteNote(id) {
      await api(notePath(id), { method: "DELETE" });
    },

    async toggleChecklistItem(noteId, blockId, itemId) {
      const note = await repository.getNote(noteId);
      if (!note) throw new Error("Note not found");
      const content = note.content.map((block) =>
        block.id === blockId && block.kind === "checklist"
          ? {
              ...block,
              items: block.items.map((item) =>
                item.id === itemId ? { ...item, done: !item.done } : item,
              ),
            }
          : block,
      );
      return repository.updateNote(noteId, { content });
    },

    async addChecklistItem(noteId, blockId, text) {
      const note = await repository.getNote(noteId);
      if (!note) throw new Error("Note not found");
      const content = note.content.map((block) =>
        block.id === blockId && block.kind === "checklist"
          ? { ...block, items: [...block.items, { id: uid("item"), text, done: false }] }
          : block,
      );
      return repository.updateNote(noteId, { content });
    },

    // ---- categories ------------------------------------------------------
    async listCategories() {
      const data = await api<{ categories: Category[] }>("/api/categories");
      return data.categories;
    },

    async createCategory(name, emoji = "📝", id?: string) {
      const data = await api<{ category: Category }>("/api/categories", {
        method: "POST",
        body: JSON.stringify({ name, emoji, id }),
      });
      return data.category;
    },

    async deleteCategory(id) {
      await api(`/api/categories/${encodeURIComponent(id)}`, { method: "DELETE" });
    },

    // ---- collaborators ---------------------------------------------------
    async listCollaborators(noteId) {
      const data = await api<{ collaborators: Collaborator[] }>(
        `${notePath(noteId)}/collaborators`,
      );
      return data.collaborators;
    },

    async addCollaborator(noteId, email, role = "editor") {
      const data = await api<{ collaborators: Collaborator[] }>(
        `${notePath(noteId)}/collaborators`,
        { method: "POST", body: JSON.stringify({ email, role }) },
      );
      const added = data.collaborators.find(
        (person) => person.profile.email.toLowerCase() === email.toLowerCase(),
      );
      if (!added) throw new Error("Collaborator was not added");
      return added;
    },

    async updateCollaboratorRole(id, role) {
      await api(`/api/collaborators/${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: JSON.stringify({ role }),
      });
    },

    async removeCollaborator(id) {
      await api(`/api/collaborators/${encodeURIComponent(id)}`, { method: "DELETE" });
    },

    // ---- share links -----------------------------------------------------
    async listShareLinks(noteId) {
      const data = await api<{ links: ShareLink[] }>(`${notePath(noteId)}/share-links`);
      return data.links;
    },

    async createShareLink(noteId, role = "viewer", expiresAt = null) {
      const data = await api<{ link: ShareLink }>(`${notePath(noteId)}/share-links`, {
        method: "POST",
        body: JSON.stringify({ role, expiresAt }),
      });
      return data.link;
    },

    async deleteShareLink(id) {
      await api(`/api/share-links/${encodeURIComponent(id)}`, { method: "DELETE" });
    },

    async resolveShareLink(token) {
      try {
        return await api<{ note: Note; role: "viewer" | "editor" }>(
          `/api/share/${encodeURIComponent(token)}`,
        );
      } catch (error) {
        if (error instanceof ApiError && (error.status === 404 || error.status === 410)) return null;
        throw error;
      }
    },

    // ---- media -----------------------------------------------------------
    async uploadNoteImage(_noteId, file) {
      const form = new FormData();
      form.append("file", file);
      form.append("kind", "image");
      const data = await api<{ url: string }>("/api/media/upload", { method: "POST", body: form });
      return data.url;
    },

    // ---- realtime (polling; presence uses SSE) ----------------------------
    subscribeToNote(noteId, onChange: (note: Note | null, event: NoteChangeEvent) => void) {
      let stopped = false;
      let lastSeen = "";
      let timer: number | null = null;

      const schedule = () => {
        if (!stopped) timer = window.setTimeout(() => void poll(), 4000);
      };

      const poll = async () => {
        if (stopped) return;
        try {
          const data = await api<{ note: Note }>(notePath(noteId));
          if (data.note.updated_at !== lastSeen) {
            const event: NoteChangeEvent = lastSeen ? "UPDATE" : "INSERT";
            lastSeen = data.note.updated_at;
            onChange(data.note, event);
          }
          schedule();
        } catch (error) {
          if (error instanceof ApiError && error.status === 404) {
            // A note created on this device is pushed by the debounced sync;
            // until the server has it, 404 means "not synced yet", not deleted.
            if (lastSeen) {
              onChange(null, "DELETE");
              stopped = true;
              return;
            }
            schedule();
            return;
          }
          schedule();
        }
      };

      void poll();
      return () => {
        stopped = true;
        if (timer) window.clearTimeout(timer);
      };
    },
  };

  return repository;
}
