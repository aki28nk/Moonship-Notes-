"use client";

import type { Block } from "@/lib/types";

/**
 * #7: automatic drafts. While you edit, snapshots of the note are kept on the
 * device (last 8 per note) so an accidental delete or a bad edit can be rolled
 * back from the Drafts menu in the editor.
 */
export interface DraftSnapshot {
  id: string;
  savedAt: number;
  title: string;
  content: Block[];
}

const KEY = (noteId: string) => `moonship:drafts:${noteId}`;
const MAX_DRAFTS = 8;

export function loadDrafts(noteId: string): DraftSnapshot[] {
  try {
    const raw = window.localStorage.getItem(KEY(noteId));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as DraftSnapshot[];
    return Array.isArray(parsed) ? parsed.filter((draft) => draft && Array.isArray(draft.content)) : [];
  } catch {
    return [];
  }
}

/** Saves a snapshot unless it is identical to the newest one. Returns the new list. */
export function saveDraft(noteId: string, title: string, content: Block[]): DraftSnapshot[] {
  const existing = loadDrafts(noteId);
  const newest = existing[0];
  const serialized = JSON.stringify(content);
  if (newest && newest.title === title && JSON.stringify(newest.content) === serialized) {
    return existing;
  }
  const next: DraftSnapshot[] = [
    { id: `draft-${Date.now()}`, savedAt: Date.now(), title, content },
    ...existing,
  ].slice(0, MAX_DRAFTS);
  try {
    window.localStorage.setItem(KEY(noteId), JSON.stringify(next));
  } catch {
    // Storage full or disabled: drafts are skipped, editing keeps working.
  }
  return next;
}

export function removeDraft(noteId: string, draftId: string): DraftSnapshot[] {
  const next = loadDrafts(noteId).filter((draft) => draft.id !== draftId);
  try {
    window.localStorage.setItem(KEY(noteId), JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}
