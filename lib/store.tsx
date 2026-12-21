"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { mockCategories, mockCollaborators, mockNotes, mockProfile } from "./seed";
import type {
  Block,
  Category,
  ChecklistBlock,
  Collaborator,
  FilterKey,
  Note,
  NoteType,
  Profile,
  ViewMode,
} from "./types";
import { safeParse, slugify, uid } from "./utils";

const STORAGE_KEY = "notes-app:v1";

interface PersistedState {
  notes: Note[];
  categories: Category[];
  viewMode: ViewMode;
}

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
  profile: Profile;
  notes: Note[];
  categories: Category[];
  collaborators: Collaborator[];
  viewMode: ViewMode;
  activeFilter: FilterKey;
  setViewMode: (mode: ViewMode) => void;
  setActiveFilter: (filter: FilterKey) => void;
  getNote: (id: string) => Note | undefined;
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
  createCategory: (name: string, emoji?: string) => Category;
  deleteCategory: (categoryId: string) => void;
  sortWithAI: () => number;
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

const AI_RULES: Array<{ slug: string; keywords: string[] }> = [
  { slug: "lectures", keywords: ["lecture", "sprint", "class", "study", "phase", "prototype", "test"] },
  { slug: "design", keywords: ["design", "moodboard", "sketch", "type", "palette", "launch", "specimen"] },
  { slug: "personal", keywords: ["grocery", "groceries", "read", "book", "personal", "buy"] },
  { slug: "ideas", keywords: ["idea", "retro", "voice", "standup", "parking"] },
];

export function NotesProvider({ children }: { children: ReactNode }) {
  const [notes, setNotes] = useState<Note[]>(mockNotes);
  const [categories, setCategories] = useState<Category[]>(mockCategories);
  const [viewMode, setViewModeState] = useState<ViewMode>("grid");
  const [activeFilter, setActiveFilter] = useState<FilterKey>("all");
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const stored = safeParse<PersistedState | null>(localStorage.getItem(STORAGE_KEY), null);
    if (stored?.notes?.length) {
      setNotes(stored.notes);
      setCategories(stored.categories ?? mockCategories);
      setViewModeState(stored.viewMode ?? "grid");
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    const payload: PersistedState = { notes, categories, viewMode };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  }, [notes, categories, viewMode, hydrated]);

  const setViewMode = useCallback((mode: ViewMode) => setViewModeState(mode), []);

  const patchNote = useCallback((noteId: string, updater: (note: Note) => Note) => {
    setNotes((prev) => prev.map((note) => (note.id === noteId ? updater(note) : note)));
  }, []);

  const getNote = useCallback((id: string) => notes.find((note) => note.id === id), [notes]);

  const childNotes = useCallback(
    (collectionId: string) =>
      notes
        .filter((note) => note.parent_collection_id === collectionId)
        .sort((a, b) => b.updated_at.localeCompare(a.updated_at)),
    [notes],
  );

  const notesForFilter = useCallback(
    (filter: FilterKey) =>
      notes
        .filter((note) => matchesFilter(note, filter))
        .sort((a, b) => {
          if (a.is_pinned !== b.is_pinned) return a.is_pinned ? -1 : 1;
          return b.updated_at.localeCompare(a.updated_at);
        }),
    [notes],
  );

  const filterCounts = useCallback(() => {
    const counts: Record<string, number> = {
      all: notes.length,
      important: notes.filter((note) => note.is_favorite).length,
      todo: notes.filter(
        (note) => note.note_type === "checklist" || note.content.some((block) => block.kind === "checklist"),
      ).length,
    };
    for (const category of categories) {
      counts[category.id] = notes.filter((note) => note.category_id === category.id).length;
    }
    return counts;
  }, [notes, categories]);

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
    (noteId: string, patch: Partial<Note>) =>
      patchNote(noteId, (note) => ({ ...note, ...patch, updated_at: patch.updated_at ?? nowIso() })),
    [patchNote],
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

  const createNote = useCallback((input?: CreateNoteInput): Note => {
    const timestamp = nowIso();
    const note: Note = {
      id: uid("note"),
      owner_id: mockProfile.id,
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
  }, []);

  const deleteNote = useCallback((noteId: string) => {
    setNotes((prev) => prev.filter((note) => note.id !== noteId && note.parent_collection_id !== noteId));
  }, []);

  const createCategory = useCallback(
    (name: string, emoji = "📝"): Category => {
      const category: Category = {
        id: uid("cat"),
        user_id: mockProfile.id,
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
    [],
  );

  const deleteCategory = useCallback((categoryId: string) => {
    setCategories((prev) => prev.filter((category) => category.id !== categoryId));
    setNotes((prev) =>
      prev.map((note) =>
        note.category_id === categoryId ? { ...note, category_id: null } : note,
      ),
    );
  }, []);

  const sortWithAI = useCallback((): number => {
    let changed = 0;
    setNotes((prev) =>
      prev.map((note) => {
        if (note.note_type === "collection") return note;
        const haystack = textOf(note);
        const rule = AI_RULES.find((entry) => entry.keywords.some((word) => haystack.includes(word)));
        if (!rule) return note;
        const category = categories.find((item) => item.slug === rule.slug);
        if (!category || note.category_id === category.id) return note;
        changed += 1;
        return { ...note, category_id: category.id };
      }),
    );
    return changed;
  }, [categories]);

  const value = useMemo<NotesContextValue>(
    () => ({
      hydrated,
      profile: mockProfile,
      notes,
      categories,
      collaborators: mockCollaborators,
      viewMode,
      activeFilter,
      setViewMode,
      setActiveFilter,
      getNote,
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
      createCategory,
      deleteCategory,
      sortWithAI,
    }),
    [
      hydrated,
      notes,
      categories,
      viewMode,
      activeFilter,
      setViewMode,
      getNote,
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
      createCategory,
      deleteCategory,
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
