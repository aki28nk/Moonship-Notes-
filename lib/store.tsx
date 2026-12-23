"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  currentProfile,
  saveProfile as saveProfileRemote,
  signInWithEmail,
  signOutOfSupabase,
  signUpWithEmail,
} from "./api/auth";
import { ApiError, api, createApiRepository } from "./api/repository";
import {
  ensureProfile,
  signInWithEmail as supabaseSignIn,
  signOutOfSupabase as supabaseSignOut,
  signUpWithEmail as supabaseSignUp,
} from "./supabase/auth";
import { getSupabaseClient, isSupabaseConfigured } from "./supabase/client";
import { directAiConfigured, runGeminiDirect } from "./ai-direct";
import {
  currentLocalAccount,
  signInLocal,
  signOutLocal,
  signUpLocal,
  updateLocalAccount,
  type LocalAccount,
} from "./local-accounts";
import { createNotesRepository } from "./supabase/notes-repository";
import {
  NoteConflictError,
  type NotesRepository,
  type ShareLink,
} from "./repository";
import type {
  Block,
  Category,
  ChecklistBlock,
  Collaborator,
  CollaboratorRole,
  FilterKey,
  Note,
  NoteType,
  Profile,
  ViewMode,
} from "./types";
import { slugify, uid, uuid } from "./utils";

const VIEW_MODE_KEY = "moonship:view-mode";

/** On-device snapshot: the APK has no API server, so local mode must survive reloads. */
const LOCAL_SNAPSHOT_KEY = "moonship:local-snapshot-v1";
/** Guest mode: use the app without an account (on-device only). */
const GUEST_KEY = "moonship:guest-v1";

interface LocalSnapshot {
  notes: Note[];
  categories: Category[];
}

export type AuthStatus = "loading" | "local" | "signed-out" | "onboarding" | "ready";

/** 410: the note was soft-deleted while an editor still had it open. */
export class NoteDeletedError extends Error {
  code = "NOTE_DELETED" as const;
  noteId: string;
  constructor(noteId: string) {
    super("This note was deleted");
    this.name = "NoteDeletedError";
    this.noteId = noteId;
  }
}

/** 410: undo arrived after the note was purged - never resurrect it. */
export class NotePurgedError extends Error {
  code = "NOTE_PURGED" as const;
  noteId: string;
  constructor(noteId: string) {
    super("Note no longer recoverable");
    this.name = "NotePurgedError";
    this.noteId = noteId;
  }
}

/** One undo entry: the id plus a snapshot, so the snackbar still knows the note after a purge. */
interface UndoEntry {
  id: string;
  note: Note;
}

const EMPTY_PROFILE: Profile = {
  id: "local",
  email: "",
  full_name: "Local user",
  username: null,
  avatar_url: null,
  created_at: "",
};

export interface CreateNoteInput {
  title?: string;
  noteType?: NoteType;
  colorTheme?: string;
  categoryId?: string | null;
  parentCollectionId?: string | null;
  emojiBadge?: string | null;
}

interface NotesContextValue {
  hydrated: boolean;
  /** "cloud" once the server session is connected (the self-hosted API). */
  syncMode: "local" | "cloud";
  /** Where the auth gate is: loading, signed-out, onboarding or ready. */
  authStatus: AuthStatus;
  profile: Profile;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string) => Promise<boolean>;
  signOut: () => Promise<void>;
  /** Uses the app without an account, keeping notes on this device. */
  continueAsGuest: () => void;
  saveProfile: (input: { full_name: string; username: string; avatar_url: string | null }) => Promise<void>;
  refreshCollaborators: (noteId: string) => Promise<void>;
  inviteCollaborator: (noteId: string, email: string, role?: CollaboratorRole) => Promise<void>;
  createShareLink: (noteId: string, role?: CollaboratorRole) => Promise<ShareLink | null>;
  notes: Note[];
  /** Soft-deleted notes (the trash), newest first - restorable with restoreNote. */
  deletedNotes: Note[];
  categories: Category[];
  collaborators: Collaborator[];
  viewMode: ViewMode;
  activeFilter: FilterKey;
  setViewMode: (mode: ViewMode) => void;
  setActiveFilter: (filter: FilterKey) => void;
  getNote: (id: string) => Note | undefined;
  /** Includes soft-deleted notes, so the editor can stay mounted and show the 410 dialog. */
  getNoteIncludingDeleted: (id: string) => Note | undefined;
  childNotes: (collectionId: string) => Note[];
  notesForFilter: (filter: FilterKey) => Note[];
  filterCounts: () => Record<string, number>;
  toggleFavorite: (noteId: string) => void;
  toggleChecklistItem: (noteId: string, blockId: string, itemId: string) => void;
  addChecklistItem: (noteId: string, blockId: string, text: string) => void;
  updateNote: (noteId: string, patch: Partial<Note>) => void;
  updateBlock: (noteId: string, blockId: string, updater: (block: Block) => Block) => void;
  addBlock: (noteId: string, block: Block, afterBlockId?: string) => void;
  removeBlock: (noteId: string, blockId: string) => void;
  createNote: (input?: CreateNoteInput) => Note;
  deleteNote: (noteId: string) => void;
  restoreNote: (noteId: string) => Note;
  /** LIFO undo of the most recent delete; null when the stack is empty, throws NotePurgedError when the note is gone. */
  undoDelete: () => Note | null;
  /** Drop the undo entry for this note (snackbar dismissed or expired); others stay. */
  dismissUndo: (noteId: string) => void;
  purgeNote: (noteId: string) => void;
  lastDeletedNote: Note | null;
  searchNotes: (query: string) => Note[];
  createCategory: (name: string, emoji?: string) => Category;
  deleteCategory: (categoryId: string) => void;
  /** Apply a note that arrived from realtime without echoing it back. */
  applyRemoteNote: (note: Note) => void;
  removeRemoteNote: (noteId: string) => void;
  /** Re-file every note with AI and return how many were updated. */
  sortWithAI: () => Promise<number>;
}

const NotesContext = createContext<NotesContextValue | null>(null);

const nowIso = () => new Date().toISOString();

function matchesFilter(note: Note, filter: FilterKey): boolean {
  if (filter === "all") return true;
  if (filter === "important") return note.is_favorite;
  if (filter === "todo")
    return note.note_type === "checklist" || note.content.some((block) => block.kind === "checklist");
  return note.category_id === filter;
}

function textOf(note: Note): string {
  const blocks = note.content
    .map((block) => {
      if (block.kind === "checklist") return block.items.map((item) => item.text).join(" ");
      if ("text" in block) return block.text;
      if ("caption" in block && block.caption) return block.caption;
      return "";
    })
    .join(" ");
  return `${note.title} ${blocks}`.toLowerCase();
}

export function NotesProvider({ children }: { children: ReactNode }) {
  const [notes, setNotes] = useState<Note[]>([]);
  /** LIFO stack backing the undo snackbar; snapshots survive a purge. */
  const [deletedStack, setDeletedStack] = useState<UndoEntry[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [viewMode, setViewModeState] = useState<ViewMode>("grid");
  const [activeFilter, setActiveFilter] = useState<FilterKey>("all");
  const [hydrated, setHydrated] = useState(false);
  const [profile, setProfile] = useState<Profile>(EMPTY_PROFILE);
  const [authStatus, setAuthStatus] = useState<AuthStatus>("loading");
  const [collaborators, setCollaborators] = useState<Collaborator[]>([]);
  const [syncMode, setSyncMode] = useState<"local" | "cloud">("local");
  /** On-device account when there is no API server and no Supabase. */
  const [localAccount, setLocalAccount] = useState<LocalAccount | null>(null);
  const [loadedSnapshotKey, setLoadedSnapshotKey] = useState<string | null>(null);
  const serverAvailable = useRef(false);
  const remoteRef = useRef<{ repository: NotesRepository } | null>(null);
  const lastSyncedNotes = useRef<Map<string, Note>>(new Map());
  const lastSyncedCategories = useRef<Map<string, Category>>(new Map());
  const pendingSince = useRef<number | null>(null);

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(VIEW_MODE_KEY);
      if (stored === "grid" || stored === "list") setViewModeState(stored);
    } catch {
      /* storage disabled: keep the default */
    }
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(VIEW_MODE_KEY, viewMode);
    } catch {
      /* ignore */
    }
  }, [viewMode]);

  // Local-first: hydrate the on-device snapshot before the session loads, and
  // keep writing it so the APK (no API server) survives reloads. With an
  // on-device account the snapshot is scoped to that account.
  const snapshotKey = localAccount ? `${LOCAL_SNAPSHOT_KEY}:${localAccount.id}` : LOCAL_SNAPSHOT_KEY;

  useEffect(() => {
    try {
      let raw = window.localStorage.getItem(snapshotKey);
      if (!raw && localAccount) {
        // First sign-in on this device keeps the notes from before accounts existed.
        const legacy = window.localStorage.getItem(LOCAL_SNAPSHOT_KEY);
        if (legacy) {
          window.localStorage.setItem(snapshotKey, legacy);
          raw = legacy;
        }
      }
      if (raw) {
        const stored = JSON.parse(raw) as Partial<LocalSnapshot>;
        if (Array.isArray(stored.notes)) setNotes(stored.notes);
        if (Array.isArray(stored.categories)) setCategories(stored.categories);
      } else if (localAccount) {
        setNotes([]);
        setCategories([]);
      }
    } catch {
      /* corrupted snapshot: start empty */
    } finally {
      setLoadedSnapshotKey(snapshotKey);
    }
  }, [snapshotKey, localAccount]);

  useEffect(() => {
    // Never overwrite a snapshot before it was read, or while signed out.
    if (loadedSnapshotKey !== snapshotKey) return;
    if (authStatus === "signed-out" || authStatus === "loading") return;
    try {
      window.localStorage.setItem(snapshotKey, JSON.stringify({ notes, categories }));
    } catch {
      /* storage full or disabled */
    }
  }, [notes, categories, snapshotKey, loadedSnapshotKey, authStatus]);

  /** Load (or reload) the signed-in session and everything it can see. */
  const bootstrap = useCallback(async () => {
    // Real accounts: when Supabase is configured, that session wins - in the
    // APK too, where no API server exists.
    if (isSupabaseConfigured()) {
      const client = getSupabaseClient();
      if (client) {
        const { data } = await client.auth.getSession();
        if (!data.session?.user) {
          remoteRef.current = null;
          lastSyncedNotes.current.clear();
          lastSyncedCategories.current.clear();
          setProfile(EMPTY_PROFILE);
          setNotes([]);
          setCategories([]);
          setCollaborators([]);
          setSyncMode("local");
          setAuthStatus("signed-out");
          return;
        }
        const nextProfile = await ensureProfile(data.session.user);
        setProfile(nextProfile);
        const repository = createNotesRepository(client);
        remoteRef.current = { repository };
        const [remoteNotes, remoteCategories] = await Promise.all([
          repository.listNotes(),
          repository.listCategories(),
        ]);
        lastSyncedNotes.current = new Map(remoteNotes.map((note) => [note.id, note]));
        lastSyncedCategories.current = new Map(remoteCategories.map((category) => [category.id, category]));
        setNotes(remoteNotes);
        setCategories(remoteCategories);
        setCollaborators([]);
        setSyncMode("cloud");
        setAuthStatus(nextProfile.username ? "ready" : "onboarding");
        return;
      }
    }

    let nextProfile: Profile | null = null;
    try {
      nextProfile = await currentProfile();
      serverAvailable.current = true;
    } catch (error) {
      // Static APK shell: no API server. Real on-device accounts take over.
      // 0 = no server, 404 = the API routes are not in this build (static shell).
      if (
        (error instanceof ApiError && (error.status === 0 || error.status === 404)) ||
        error instanceof TypeError
      ) {
        serverAvailable.current = false;
        const account = currentLocalAccount();
        if (!account) {
          setLocalAccount(null);
          setProfile(EMPTY_PROFILE);
          setSyncMode("local");
          let guest = false;
          try {
            guest = window.localStorage.getItem(GUEST_KEY) === "1";
          } catch {
            // storage disabled: no guest session
          }
          if (guest) {
            setAuthStatus("local");
            return;
          }
          setNotes([]);
          setCategories([]);
          setAuthStatus("signed-out");
          return;
        }
        setLocalAccount(account);
        setProfile({
          id: account.id,
          email: account.email,
          full_name: account.fullName,
          username: account.username,
          avatar_url: account.avatarUrl,
          created_at: account.createdAt,
        });
        setSyncMode("local");
        setAuthStatus(account.username ? "ready" : "onboarding");
        return;
      }
      throw error;
    }
    if (!nextProfile) {
      remoteRef.current = null;
      lastSyncedNotes.current.clear();
      lastSyncedCategories.current.clear();
      setProfile(EMPTY_PROFILE);
      setNotes([]);
      setCategories([]);
      setCollaborators([]);
      setSyncMode("local");
      setAuthStatus("signed-out");
      return;
    }

    setProfile(nextProfile);
    const repository = createApiRepository();
    remoteRef.current = { repository };
    const [remoteNotes, remoteCategories] = await Promise.all([
      repository.listNotes(),
      repository.listCategories(),
    ]);
    lastSyncedNotes.current = new Map(remoteNotes.map((note) => [note.id, note]));
    lastSyncedCategories.current = new Map(remoteCategories.map((category) => [category.id, category]));
    setNotes(remoteNotes);
    setCategories(remoteCategories);
    setCollaborators([]);
    setSyncMode("cloud");
    setAuthStatus(nextProfile.username ? "ready" : "onboarding");
  }, []);

  useEffect(() => {
    let cancelled = false;
    void bootstrap()
      .catch((error) => {
        console.warn("[api] could not restore the session", error);
        if (!cancelled) setAuthStatus("signed-out");
      })
      .finally(() => {
        if (!cancelled) setHydrated(true);
      });
    return () => {
      cancelled = true;
    };
  }, [bootstrap]);

  // Push local mutations to the server (debounced with a max wait so a long
  // editing session still reaches the backend). Categories go first so foreign
  // keys resolve, and updates are compare-and-set on updated_at.
  useEffect(() => {
    const remote = remoteRef.current;
    if (syncMode !== "cloud" || !remote) return;
    const repository = remote.repository;

    if (pendingSince.current === null) pendingSince.current = Date.now();
    const waited = Date.now() - pendingSince.current;
    const timer = window.setTimeout(() => {
      pendingSince.current = null;
      void (async () => {
        try {
          const previousCategories = lastSyncedCategories.current;
          const currentCategories = new Map(categories.map((category) => [category.id, category]));
          for (const category of categories) {
            if (previousCategories.has(category.id)) continue;
            const saved = await repository.createCategory(category.name, category.emoji, category.id);
            previousCategories.set(saved.id, saved);
          }
          for (const id of [...previousCategories.keys()]) {
            if (currentCategories.has(id)) continue;
            await repository.deleteCategory(id);
            previousCategories.delete(id);
          }

          const ordered = [...notes].sort(
            (a, b) => Number(Boolean(a.parent_collection_id)) - Number(Boolean(b.parent_collection_id)),
          );
          for (const note of ordered) {
            const previous = lastSyncedNotes.current.get(note.id);
            if (!previous) {
              const created = await repository.createNote({
                id: note.id,
                title: note.title,
                noteType: note.note_type,
                colorTheme: note.color_theme,
                categoryId: note.category_id,
                parentCollectionId: note.parent_collection_id,
                emojiBadge: note.emoji_badge,
              });
              lastSyncedNotes.current.set(created.id, created);
              const saved = await repository.updateNote(note.id, {
                content: note.content,
                cover_image_url: note.cover_image_url,
                is_favorite: note.is_favorite,
                is_pinned: note.is_pinned,
                ai_summary: note.ai_summary,
                ai_confidence: note.ai_confidence,
              });
              lastSyncedNotes.current.set(saved.id, saved);
            } else if (JSON.stringify(previous) !== JSON.stringify(note)) {
              try {
                const saved = await repository.updateNote(
                  note.id,
                  {
                    title: note.title,
                    content: note.content,
                    category_id: note.category_id,
                    parent_collection_id: note.parent_collection_id,
                    cover_image_url: note.cover_image_url,
                    color_theme: note.color_theme,
                    emoji_badge: note.emoji_badge,
                    is_favorite: note.is_favorite,
                    is_pinned: note.is_pinned,
                    ai_summary: note.ai_summary,
                    ai_confidence: note.ai_confidence,
                    deleted_at: note.deleted_at ?? null,
                  },
                  { expectedUpdatedAt: previous.updated_at },
                );
                lastSyncedNotes.current.set(saved.id, saved);
                setNotes((prev) =>
                  prev.map((local) =>
                    local.id === saved.id && JSON.stringify(local) === JSON.stringify(note) ? saved : local,
                  ),
                );
              } catch (error) {
                if (!(error instanceof NoteConflictError)) throw error;
                // Changed elsewhere while we were editing: adopt the server
                // copy instead of silently clobbering the other writer.
                const remoteNote = await repository.getNote(note.id);
                if (!remoteNote) continue;
                lastSyncedNotes.current.set(remoteNote.id, remoteNote);
                setNotes((prev) => prev.map((local) => (local.id === remoteNote.id ? remoteNote : local)));
              }
            }
          }

          const currentIds = new Set(notes.map((note) => note.id));
          for (const id of [...lastSyncedNotes.current.keys()]) {
            if (currentIds.has(id)) continue;
            await repository.deleteNote(id);
            lastSyncedNotes.current.delete(id);
          }
        } catch (error) {
          console.warn("[api] sync failed - will retry on the next change", error);
        }
      })();
    }, waited > 1500 ? 0 : 450);

    return () => window.clearTimeout(timer);
  }, [notes, categories, syncMode]);

  const setViewMode = useCallback((mode: ViewMode) => setViewModeState(mode), []);

  /** Every mutator goes through here, so a soft-deleted note can never be patched. */
  const patchNote = useCallback(
    (noteId: string, updater: (note: Note) => Note) => {
      const target = notes.find((note) => note.id === noteId);
      if (target?.deleted_at) throw new NoteDeletedError(noteId);
      setNotes((prev) => prev.map((note) => (note.id === noteId ? updater(note) : note)));
    },
    [notes],
  );

  /**
   * Merge a realtime note into local state. If the local copy has unsaved
   * edits we keep them (the next push resolves the conflict with the server),
   * otherwise we take the server copy.
   */
  const applyRemoteNote = useCallback((note: Note) => {
    setNotes((prev) =>
      prev.map((local) => {
        if (local.id !== note.id) return local;
        const synced = lastSyncedNotes.current.get(note.id);
        const clean = !synced || JSON.stringify(local) === JSON.stringify(synced);
        return clean ? note : local;
      }),
    );
    lastSyncedNotes.current.set(note.id, note);
  }, []);

  const removeRemoteNote = useCallback((noteId: string) => {
    lastSyncedNotes.current.delete(noteId);
    setNotes((prev) => prev.filter((note) => note.id !== noteId && note.parent_collection_id !== noteId));
  }, []);

  const continueAsGuest = useCallback(() => {
    try {
      window.localStorage.setItem(GUEST_KEY, "1");
    } catch {
      // Session-only guest mode then.
    }
    setLocalAccount(null);
    setProfile(EMPTY_PROFILE);
    setSyncMode("local");
    setAuthStatus("local");
  }, []);

  const signIn = useCallback(
    async (email: string, password: string) => {
      if (isSupabaseConfigured()) await supabaseSignIn(email, password);
      else if (serverAvailable.current) await signInWithEmail(email, password);
      else await signInLocal(email, password);
      await bootstrap();
    },
    [bootstrap],
  );

  const signUp = useCallback(
    async (email: string, password: string) => {
      if (isSupabaseConfigured()) {
        const needsConfirmation = await supabaseSignUp(email, password);
        await bootstrap();
        return needsConfirmation;
      }
      if (serverAvailable.current) {
        const needsConfirmation = await signUpWithEmail(email, password);
        await bootstrap();
        return needsConfirmation;
      }
      await signUpLocal(email, password);
      await bootstrap();
      return false;
    },
    [bootstrap],
  );

  const signOut = useCallback(async () => {
    if (isSupabaseConfigured()) await supabaseSignOut();
    else if (serverAvailable.current) await signOutOfSupabase();
    else {
      signOutLocal();
      try {
        window.localStorage.removeItem(GUEST_KEY);
      } catch {
        // ignore
      }
    }
    setLocalAccount(null);
    remoteRef.current = null;
    lastSyncedNotes.current.clear();
    lastSyncedCategories.current.clear();
    setNotes([]);
    setCategories([]);
    setCollaborators([]);
    setProfile(EMPTY_PROFILE);
    setSyncMode("local");
    setAuthStatus("signed-out");
  }, []);

  const saveProfile = useCallback(
    async (input: { full_name: string; username: string; avatar_url: string | null }) => {
      if (localAccount) {
        const saved = updateLocalAccount(localAccount.id, {
          fullName: input.full_name,
          username: input.username,
          avatarUrl: input.avatar_url,
        });
        if (saved) setLocalAccount(saved);
        setProfile({
          ...profile,
          full_name: input.full_name,
          username: input.username,
          avatar_url: input.avatar_url,
        });
        setAuthStatus("ready");
        return;
      }
      const saved = await saveProfileRemote(profile.id, input);
      setProfile(saved);
      setAuthStatus("ready");
    },
    [profile, localAccount],
  );

  const refreshCollaborators = useCallback(async (noteId: string) => {
    const repository = remoteRef.current?.repository;
    if (!repository) return;
    setCollaborators(await repository.listCollaborators(noteId));
  }, []);

  const inviteCollaborator = useCallback(
    async (noteId: string, email: string, role: CollaboratorRole = "editor") => {
      const repository = remoteRef.current?.repository;
      if (!repository) throw new Error("You are not connected to the server");
      await repository.addCollaborator(noteId, email, role);
      setCollaborators(await repository.listCollaborators(noteId));
    },
    [],
  );

  const createShareLink = useCallback(async (noteId: string, role: CollaboratorRole = "viewer") => {
    const repository = remoteRef.current?.repository;
    if (!repository) return null;
    return repository.createShareLink(noteId, role);
  }, []);

  /** Soft-deleted notes stay in state for undo, but never reach the UI. */
  const liveNotes = useMemo(() => notes.filter((note) => !note.deleted_at), [notes]);
  /** The trash drawer: deleted notes, newest first. */
  const deletedNotes = useMemo(
    () =>
      notes
        .filter((note) => note.deleted_at)
        .sort((a, b) => (b.deleted_at ?? "").localeCompare(a.deleted_at ?? "")),
    [notes],
  );

  const getNote = useCallback((id: string) => liveNotes.find((note) => note.id === id), [liveNotes]);
  const getNoteIncludingDeleted = useCallback(
    (id: string) => notes.find((note) => note.id === id),
    [notes],
  );

  const childNotes = useCallback(
    (collectionId: string) =>
      liveNotes
        .filter((note) => note.parent_collection_id === collectionId)
        .sort((a, b) => b.updated_at.localeCompare(a.updated_at)),
    [liveNotes],
  );

  const notesForFilter = useCallback(
    (filter: FilterKey) =>
      liveNotes
        .filter((note) => matchesFilter(note, filter))
        .sort((a, b) => {
          if (a.is_pinned !== b.is_pinned) return a.is_pinned ? -1 : 1;
          return b.updated_at.localeCompare(a.updated_at);
        }),
    [liveNotes],
  );

  const filterCounts = useCallback(() => {
    const counts: Record<string, number> = {
      all: liveNotes.length,
      important: liveNotes.filter((note) => note.is_favorite).length,
      todo: liveNotes.filter(
        (note) => note.note_type === "checklist" || note.content.some((block) => block.kind === "checklist"),
      ).length,
    };
    for (const category of categories) {
      counts[category.id] = liveNotes.filter((note) => note.category_id === category.id).length;
    }
    return counts;
  }, [liveNotes, categories]);

  /** Literal term matching: regex/quote characters in the query are harmless. */
  const searchNotes = useCallback(
    (query: string) => {
      const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
      if (terms.length === 0) return notesForFilter("all");
      const categoryName = new Map(categories.map((category) => [category.id, category.name.toLowerCase()]));
      return liveNotes
        .filter((note) => {
          const haystack = `${textOf(note)} ${categoryName.get(note.category_id ?? "") ?? ""}`;
          return terms.every((term) => haystack.includes(term));
        })
        .sort((a, b) => b.updated_at.localeCompare(a.updated_at));
    },
    [liveNotes, categories, notesForFilter],
  );

  const toggleFavorite = useCallback(
    (noteId: string) =>
      patchNote(noteId, (note) => ({ ...note, is_favorite: !note.is_favorite, updated_at: nowIso() })),
    [patchNote],
  );

  const toggleChecklistItem = useCallback(
    (noteId: string, blockId: string, itemId: string) =>
      patchNote(noteId, (note) => ({
        ...note,
        updated_at: nowIso(),
        content: note.content.map((block) => {
          if (block.id !== blockId || block.kind !== "checklist") return block;
          return {
            ...block,
            items: block.items.map((item) =>
              item.id === itemId ? { ...item, done: !item.done } : item,
            ),
          };
        }),
      })),
    [patchNote],
  );

  const addChecklistItem = useCallback(
    (noteId: string, blockId: string, text: string) =>
      patchNote(noteId, (note) => ({
        ...note,
        updated_at: nowIso(),
        content: note.content.map((block): Block => {
          if (block.id !== blockId || block.kind !== "checklist") return block;
          const next: ChecklistBlock = {
            ...block,
            items: [...block.items, { id: uid("item"), text, done: false }],
          };
          return next;
        }),
      })),
    [patchNote],
  );

  const updateNote = useCallback(
    (noteId: string, patch: Partial<Note>) => {
      const target = notes.find((note) => note.id === noteId);
      if (target?.deleted_at) throw new NoteDeletedError(noteId);
      patchNote(noteId, (note) => ({ ...note, ...patch, updated_at: patch.updated_at ?? nowIso() }));
    },
    [notes, patchNote],
  );

  const updateBlock = useCallback(
    (noteId: string, blockId: string, updater: (block: Block) => Block) =>
      patchNote(noteId, (note) => ({
        ...note,
        updated_at: nowIso(),
        content: note.content.map((block) => (block.id === blockId ? updater(block) : block)),
      })),
    [patchNote],
  );

  const addBlock = useCallback(
    (noteId: string, block: Block, afterBlockId?: string) =>
      patchNote(noteId, (note) => {
        if (!afterBlockId) return { ...note, updated_at: nowIso(), content: [...note.content, block] };
        const index = note.content.findIndex((item) => item.id === afterBlockId);
        if (index === -1) return { ...note, updated_at: nowIso(), content: [...note.content, block] };
        const content = [...note.content];
        content.splice(index + 1, 0, block);
        return { ...note, updated_at: nowIso(), content };
      }),
    [patchNote],
  );

  const removeBlock = useCallback(
    (noteId: string, blockId: string) =>
      patchNote(noteId, (note) => ({
        ...note,
        updated_at: nowIso(),
        content: note.content.filter((block) => block.id !== blockId),
      })),
    [patchNote],
  );

  const createNote = useCallback(
    (input?: CreateNoteInput): Note => {
      const timestamp = nowIso();
      const note: Note = {
        id: uuid(),
        owner_id: profile.id,
        parent_collection_id: input?.parentCollectionId ?? null,
        category_id: input?.categoryId ?? null,
        title: input?.title ?? "Untitled Note",
        note_type: input?.noteType ?? "text",
        content: [{ id: uid("block"), kind: "paragraph", text: "" }],
        cover_image_url: null,
        color_theme: input?.colorTheme ?? "#F5EED8",
        emoji_badge: input?.emojiBadge ?? null,
        is_favorite: false,
        is_pinned: false,
        ai_summary: null,
        ai_confidence: null,
        created_at: timestamp,
        updated_at: timestamp,
      };
      setNotes((prev) => [note, ...prev]);
      return note;
    },
    [profile.id],
  );

  /**
   * Soft delete: `updated_at` is left untouched so undo restores the same id,
   * tags and list position. Children of a collection are deleted with it.
   */
  const deleteNote = useCallback(
    (noteId: string) => {
      const target = notes.find((note) => note.id === noteId);
      // Already deleted (or gone): keep the undo stack free of duplicates.
      if (!target || target.deleted_at) return;
      const deletedAt = nowIso();
      setNotes((prev) =>
        prev.map((note) =>
          note.id === noteId || note.parent_collection_id === noteId
            ? { ...note, deleted_at: deletedAt }
            : note,
        ),
      );
      setDeletedStack((prev) =>
        [...prev, { id: noteId, note: { ...target, deleted_at: deletedAt } }].slice(-10),
      );
    },
    [notes],
  );

  const restoreNote = useCallback(
    (noteId: string): Note => {
      const target = notes.find((note) => note.id === noteId);
      if (!target) throw new NotePurgedError(noteId);
      if (!target.deleted_at) return target;
      const deletedAt = target.deleted_at;
      setNotes((prev) =>
        prev.map((note) =>
          note.id === noteId || (note.parent_collection_id === noteId && note.deleted_at === deletedAt)
            ? { ...note, deleted_at: null }
            : note,
        ),
      );
      setDeletedStack((prev) => prev.filter((entry) => entry.id !== noteId));
      return { ...target, deleted_at: null };
    },
    [notes],
  );

  /** No-op on an empty stack - it must not pretend something was purged. */
  const undoDelete = useCallback((): Note | null => {
    const entry = deletedStack[deletedStack.length - 1];
    if (!entry) return null;
    return restoreNote(entry.id);
  }, [deletedStack, restoreNote]);

  /** Snackbar dismissed: drop only that note's entry, never someone else's. */
  const dismissUndo = useCallback(
    (noteId: string) => setDeletedStack((prev) => prev.filter((entry) => entry.id !== noteId)),
    [],
  );

  /**
   * Purge removes the row but keeps the stack entry, so Undo on it surfaces
   * NOTE_PURGED ("Note no longer recoverable") instead of silently vanishing.
   */
  const purgeNote = useCallback((noteId: string) => {
    setNotes((prev) => prev.filter((note) => note.id !== noteId && note.parent_collection_id !== noteId));
  }, []);

  const lastDeletedNote = useMemo(
    () => deletedStack[deletedStack.length - 1]?.note ?? null,
    [deletedStack],
  );

  const createCategory = useCallback(
    (name: string, emoji = "📝"): Category => {
      const category: Category = {
        id: uuid(),
        user_id: profile.id,
        name,
        slug: slugify(name),
        emoji,
        color_hex: "#F5EED8",
        is_ai_generated: false,
        created_at: nowIso(),
      };
      setCategories((prev) => [...prev, category]);
      return category;
    },
    [profile.id],
  );

  const deleteCategory = useCallback((categoryId: string) => {
    setCategories((prev) => prev.filter((category) => category.id !== categoryId));
    setNotes((prev) =>
      prev.map((note) =>
        note.category_id === categoryId ? { ...note, category_id: null } : note,
      ),
    );
  }, []);

  const sortWithAI = useCallback(async (): Promise<number> => {
    if (!remoteRef.current) {
      // Local mode: with a Gemini key the AI actually files the notes...
      if (directAiConfigured() && categories.length > 0) {
        try {
          const picked = new Map<string, string>();
          const live = notes.filter((note) => !note.deleted_at).slice(0, 30);
          for (const note of live) {
            const result = await runGeminiDirect({
              action: "categorize",
              text: textOf(note),
              categories: categories.map((category) => category.name),
            });
            const match = categories.find(
              (category) => category.name.toLowerCase() === (result.category ?? "").toLowerCase(),
            );
            if (match && match.id !== note.category_id) picked.set(note.id, match.id);
          }
          if (picked.size > 0) {
            setNotes((prev) =>
              prev.map((note) =>
                picked.has(note.id)
                  ? { ...note, category_id: picked.get(note.id) as string, updated_at: nowIso() }
                  : note,
              ),
            );
          }
          return picked.size;
        } catch (error) {
          console.warn("[ai] direct sort failed, using the keyword heuristic", error);
        }
      }
      // ...and without one, file notes with a keyword heuristic against the
      // category names so the action still does something honest.
      let changed = 0;
      setNotes((prev) =>
        prev.map((note) => {
          if (note.deleted_at) return note;
          const text = textOf(note).toLowerCase();
          let best: (typeof categories)[number] | null = null;
          let bestScore = 0;
          for (const category of categories) {
            const score = category.name
              .toLowerCase()
              .split(/\s+/)
              .filter((term) => term.length > 2)
              .reduce((sum, term) => sum + (text.includes(term) ? 1 : 0), 0);
            if (score > bestScore) {
              bestScore = score;
              best = category;
            }
          }
          if (!best || best.id === note.category_id) return note;
          changed += 1;
          return { ...note, category_id: best.id, updated_at: nowIso() };
        }),
      );
      return changed;
    }
    const result = await api<{ updated: number; notes: Note[] }>("/api/ai/resort-all", {
      method: "POST",
    });
    if (result.notes.length > 0) {
      setNotes((prev) =>
        prev.map((note) => result.notes.find((saved) => saved.id === note.id) ?? note),
      );
      for (const saved of result.notes) lastSyncedNotes.current.set(saved.id, saved);
    }
    const categoriesNow = await remoteRef.current.repository.listCategories();
    lastSyncedCategories.current = new Map(categoriesNow.map((category) => [category.id, category]));
    setCategories(categoriesNow);
    return result.updated;
  }, [categories, notes]);

  const value = useMemo<NotesContextValue>(
    () => ({
      hydrated,
      syncMode,
      authStatus,
      profile,
      signIn,
      signUp,
      signOut,
      continueAsGuest,
      saveProfile,
      refreshCollaborators,
      inviteCollaborator,
      createShareLink,
      notes: liveNotes,
      deletedNotes,
      categories,
      collaborators,
      viewMode,
      activeFilter,
      setViewMode,
      setActiveFilter,
      getNote,
      getNoteIncludingDeleted,
      childNotes,
      notesForFilter,
      filterCounts,
      toggleFavorite,
      toggleChecklistItem,
      addChecklistItem,
      updateNote,
      updateBlock,
      addBlock,
      removeBlock,
      createNote,
      deleteNote,
      restoreNote,
      undoDelete,
      dismissUndo,
      purgeNote,
      lastDeletedNote,
      searchNotes,
      createCategory,
      deleteCategory,
      applyRemoteNote,
      removeRemoteNote,
      sortWithAI,
    }),
    [
      hydrated,
      syncMode,
      authStatus,
      profile,
      signIn,
      signUp,
      signOut,
      continueAsGuest,
      saveProfile,
      refreshCollaborators,
      inviteCollaborator,
      createShareLink,
      liveNotes,
      deletedNotes,
      categories,
      collaborators,
      viewMode,
      activeFilter,
      setViewMode,
      getNote,
      getNoteIncludingDeleted,
      childNotes,
      notesForFilter,
      filterCounts,
      toggleFavorite,
      toggleChecklistItem,
      addChecklistItem,
      updateNote,
      updateBlock,
      addBlock,
      removeBlock,
      createNote,
      deleteNote,
      restoreNote,
      undoDelete,
      dismissUndo,
      purgeNote,
      lastDeletedNote,
      searchNotes,
      createCategory,
      deleteCategory,
      applyRemoteNote,
      removeRemoteNote,
      sortWithAI,
    ],
  );

  return <NotesContext.Provider value={value}>{children}</NotesContext.Provider>;
}

export function useNotes(): NotesContextValue {
  const context = useContext(NotesContext);
  if (!context) throw new Error("useNotes must be used inside <NotesProvider>");
  return context;
}
