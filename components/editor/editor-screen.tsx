"use client";

import { Check, ChevronLeft, ChevronRight, Heart, History, Loader2, Palette, Ruler, Share as ShareIcon, Sparkles, Tag, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { usePresence } from "@/hooks/use-presence";
import { AiUnavailableError, suggestCategory, suggestTitle, summarizeNote } from "@/lib/ai";
import { commitHaptic, tapHaptic } from "@/lib/native/haptics";
import { applyStatusBar } from "@/lib/native/status-bar";
import { playPageSound } from "@/lib/native/sound";
import { NoteDeletedError, useNotes } from "@/lib/store";
import { createApiRepository } from "@/lib/api/repository";
import type { Block, Note, ParagraphBlock, Stroke } from "@/lib/types";
import { uid } from "@/lib/utils";
import { NOTE_COLORS } from "@/lib/note-colors";
import { ColorWheel } from "@/components/ui/color-wheel";
import { AvatarStack } from "./avatar-stack";
import { BlockView } from "./block-view";
import { type SelectionPayload } from "./editable-text";
import { FormatBar } from "./format-bar";
import { InlineToolPill, type InsertKind } from "./inline-tool-pill";
import { SelectionToolbar } from "./selection-toolbar";
import { ShareSheet } from "./share-sheet";
import { DraftsSheet } from "./drafts-sheet";
import { loadDrafts, saveDraft } from "@/lib/drafts";

const AVATAR_COLORS = ["#E67550", "#9EC5E5", "#B8E068", "#F8D856", "#C9A7E8"];

const blockText = (block: Block): string => {
  if (block.kind === "checklist") return block.items.map((item) => item.text).join(" ");
  if (block.kind === "image") return block.caption ?? "";
  if (block.kind === "drawing" || block.kind === "divider" || block.kind === "page") return "";
  if (block.kind === "reminder") return block.text;
  if (block.kind === "timer") return block.label;
  return block.text;
};

export function EditorScreen({ note }: { note: Note }) {
  const router = useRouter();
  const {
    updateNote,
    restoreNote,
    deleteNote,
    addBlock,
    updateBlock,
    collaborators,
    categories,
    refreshCollaborators,
    applyRemoteNote,
    removeRemoteNote,
  } = useNotes();
  const [activeBlockId, setActiveBlockId] = useState<string | null>(note.content[0]?.id ?? null);
  const [selection, setSelection] = useState<SelectionPayload | null>(null);
  const [shareOpen, setShareOpen] = useState(false);
  const [deletedDialog, setDeletedDialog] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [wheelOpen, setWheelOpen] = useState(false);
  const [ruled, setRuled] = useState(false);
  const [aiBusy, setAiBusy] = useState<null | "summary" | "title" | "category">(null);
  const [aiNotice, setAiNotice] = useState<string | null>(null);
  // #47 / #48: slide pages inside a note (only when it has page breaks).
  const [pageIndex, setPageIndex] = useState(0);
  const [pageDirection, setPageDirection] = useState<1 | -1>(1);
  const [draftsOpen, setDraftsOpen] = useState(false);

  useEffect(() => {
    try {
      setRuled(window.localStorage.getItem("moonship:ruled") === "1");
    } catch {
      // Storage disabled: paper stays unruled.
    }
  }, []);

  // #1: the status bar follows the note page colour.
  useEffect(() => {
    void applyStatusBar(note.color_theme, true);
  }, [note.color_theme]);

  const toggleRuled = () => {
    void tapHaptic();
    const next = !ruled;
    setRuled(next);
    try {
      window.localStorage.setItem("moonship:ruled", next ? "1" : "0");
    } catch {
      // Not persisted, still applies for this session.
    }
  };
  const titleRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  /** True while this editor itself deleted the note: skip the 410 dialog and leave. */
  const deletingRef = useRef(false);
  const pageSwipeRef = useRef<{ x: number; y: number } | null>(null);

  /** Delete from inside the editor; the global Undo snackbar can bring it back. */
  const removeNote = () => {
    if (deletingRef.current) return;
    deletingRef.current = true;
    void commitHaptic();
    deleteNote(note.id);
    router.push(note.parent_collection_id ? `/notes?id=${note.parent_collection_id}` : "/");
  };

  const blockIds = useMemo(() => note.content.map((block) => block.id), [note.content]);

  const pages = useMemo(() => {
    const result: Block[][] = [[]];
    for (const block of note.content) {
      if (block.kind === "page") {
        result.push([]);
        continue;
      }
      result[result.length - 1].push(block);
    }
    return result;
  }, [note.content]);
  const paged = pages.length > 1;
  const page = pages[Math.min(pageIndex, pages.length - 1)] ?? [];

  // #7: keep a rolling set of draft snapshots while this note is edited.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      // Skip a pristine, untouched note - anything else (even a drawing or a
      // page break) is worth a snapshot.
      const pristine =
        !note.title.trim() &&
        note.content.length <= 1 &&
        note.content.every((block) => ("text" in block ? !block.text : false));
      if (pristine) return;
      saveDraft(note.id, note.title, note.content);
    }, 3000);
    return () => window.clearTimeout(timer);
  }, [note.id, note.title, note.content]);

  useEffect(() => {
    setPageIndex(0);
  }, [note.id]);
  useEffect(() => {
    if (pageIndex > pages.length - 1) setPageIndex(Math.max(0, pages.length - 1));
  }, [pageIndex, pages.length]);

  const goToPage = (next: number) => {
    if (next < 0 || next > pages.length - 1 || next === pageIndex) return;
    setPageDirection(next > pageIndex ? 1 : -1);
    setPageIndex(next);
    playPageSound();
    void tapHaptic();
  };
  const presence = usePresence(note.id, blockIds, selection?.blockId ?? activeBlockId);
  const presenceByBlock = useMemo(() => {
    const grouped: Record<string, typeof presence> = {};
    for (const person of presence) {
      if (!person.block_id) continue;
      grouped[person.block_id] = [...(grouped[person.block_id] ?? []), person];
    }
    return grouped;
  }, [presence]);

  const activeId = selection?.blockId ?? activeBlockId;
  const activeBlock = note.content.find((block) => block.id === activeId);
  const activeParagraph =
    activeBlock && "text" in activeBlock ? (activeBlock as ParagraphBlock) : undefined;

  // Only real collaborators belong in the header: an unshared note must never
  // show "Shared to" or the owner's own avatar.
  const sharedPeople = useMemo(
    () =>
      collaborators
        .filter((person) => person.note_id === note.id)
        .map((person, index) => ({
          name: person.profile.full_name,
          color: AVATAR_COLORS[index % AVATAR_COLORS.length],
        })),
    [collaborators, note.id],
  );

  useEffect(() => {
    // Cloud mode: load this note's collaborators so the header is truthful on open.
    // Local mode has no repository, so this is a no-op.
    void refreshCollaborators(note.id).catch(() => {});
  }, [note.id, refreshCollaborators]);

  useEffect(() => {
    const element = titleRef.current;
    if (!element) return;
    element.style.height = "auto";
    element.style.height = `${element.scrollHeight}px`;
  }, [note.title]);

  useEffect(() => {
    const clear = () => setSelection(null);
    window.addEventListener("scroll", clear, { passive: true });
    return () => window.removeEventListener("scroll", clear);
  }, []);

  // Realtime content: when this note changes on another device, merge it in.
  useEffect(() => {
    const repository = createApiRepository();
    return repository.subscribeToNote(note.id, (remote, event) => {
      if (event === "DELETE" || !remote) {
        removeRemoteNote(note.id);
        router.push("/");
        return;
      }
      applyRemoteNote(remote);
    });
  }, [note.id, applyRemoteNote, removeRemoteNote, router]);

  const insertAfterActive = (block: Block) => {
    addBlock(note.id, block, activeId ?? undefined);
    setActiveBlockId(block.id);
    setSelection(null);
  };

  const appendParagraph = () => {
    const block: Block = { id: uid("block"), kind: "paragraph", text: "" };
    addBlock(note.id, block);
    setActiveBlockId(block.id);
    window.setTimeout(() => {
      document.querySelector<HTMLElement>(`[data-editable="${block.id}"]`)?.focus();
    }, 30);
  };

  const onInsert = (kind: InsertKind) => {
    if (kind === "heading") insertAfterActive({ id: uid("block"), kind: "heading", text: "" });
    if (kind === "quote") insertAfterActive({ id: uid("block"), kind: "quote", text: "" });
    if (kind === "divider") insertAfterActive({ id: uid("block"), kind: "divider" });
    if (kind === "reminder") {
      const date = new Date(Date.now() + 60 * 60 * 1000);
      const local = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}T${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
      insertAfterActive({ id: uid("block"), kind: "reminder", text: "", at: local, done: false });
    }
    if (kind === "timer") insertAfterActive({ id: uid("block"), kind: "timer", label: "", duration: 300 });
    if (kind === "page") {
      insertAfterActive({ id: uid("block"), kind: "page" });
      // Jump to the new page so the slide is visible right away.
      goToPage(pageIndex + 1);
    }
    if (kind === "checklist")
      insertAfterActive({
        id: uid("block"),
        kind: "checklist",
        items: [{ id: uid("item"), text: "", done: false }],
      });
    if (kind === "summary") void runAiSummary();
  };

  const onList = () => {
    if (!activeBlock) return;
    if (activeBlock.kind === "checklist") {
      const text = activeBlock.items.map((item) => item.text).join("\n");
      updateBlock(note.id, activeBlock.id, () => ({ id: activeBlock.id, kind: "paragraph", text }));
      return;
    }
    if ("text" in activeBlock) {
      const lines = activeBlock.text.split("\n").filter((line) => line.trim());
      updateBlock(note.id, activeBlock.id, () => ({
        id: activeBlock.id,
        kind: "checklist",
        items:
          lines.length > 0
            ? lines.map((line) => ({ id: uid("item"), text: line, done: false }))
            : [{ id: uid("item"), text: "", done: false }],
      }));
    }
  };

  const onDraw = () => {
    const strokes: Stroke[] = [];
    insertAfterActive({ id: uid("block"), kind: "drawing", strokes });
  };

  const onPickImage = async (file: File | undefined) => {
    if (!file) return;
    let url: string;
    try {
      url = await createApiRepository().uploadNoteImage(note.id, file);
    } catch {
      // Offline or unsupported format: embed the image inline instead.
      url = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () =>
          typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("Unreadable file"));
        reader.onerror = () => reject(reader.error ?? new Error("Unreadable file"));
        reader.readAsDataURL(file);
      });
    }
    insertAfterActive({
      id: uid("block"),
      kind: "image",
      url,
      alt: file.name,
      caption: "",
    });
  };

  const syncActiveText = () => {
    const id = selection?.blockId;
    if (!id) return;
    const element = document.querySelector<HTMLElement>(`[data-editable="${id}"]`);
    if (!element) return;
    updateBlock(note.id, id, (block) => ("text" in block ? { ...block, text: element.textContent ?? "" } : block));
  };

  const selectionText = () => window.getSelection()?.toString() ?? "";

  const copySelection = async () => {
    const text = selectionText();
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      /* clipboard can be blocked outside a secure context */
    }
  };

  const cutSelection = async () => {
    const text = selectionText();
    if (!text) return;
    await copySelection();
    window.getSelection()?.deleteFromDocument();
    syncActiveText();
    setSelection(null);
  };

  const duplicateSelection = async () => {
    const text = selectionText();
    if (!text) return;
    await copySelection();
    document.execCommand("insertText", false, text);
    syncActiveText();
  };

  const highlighted = Boolean(activeParagraph?.marks?.some((mark) => mark.style === "highlight"));
  const bold = Boolean(activeParagraph?.marks?.some((mark) => mark.style === "bold"));
  const italic = Boolean(activeParagraph?.marks?.some((mark) => mark.style === "italic"));

  const toggleMark = (style: "highlight" | "bold" | "italic") => {
    const domSelection = window.getSelection();
    const id = selection?.blockId;
    if (!domSelection || domSelection.isCollapsed || !id) return;
    const range = domSelection.getRangeAt(0);
    const element = document.querySelector<HTMLElement>(`[data-editable="${id}"]`);
    if (!element) return;

    const preRange = document.createRange();
    preRange.setStart(element, 0);
    preRange.setEnd(range.startContainer, range.startOffset);
    const start = preRange.toString().length;
    const length = range.toString().length;

    updateBlock(note.id, id, (block) => {
      if (block.kind !== "paragraph" && block.kind !== "heading" && block.kind !== "quote") return block;
      const marks = (block.marks ?? []).filter(
        (mark) => mark.style !== style || mark.end <= start || mark.start >= start + length,
      );
      if (!marks.some((mark) => mark.style === style && mark.start === start && mark.end === start + length)) {
        marks.push({ start, end: start + length, style });
      }
      return { ...block, marks };
    });

    // Mirror it in the DOM so the caret doesn't jump.
    try {
      const wrapper = document.createElement(style === "highlight" ? "mark" : style === "bold" ? "strong" : "em");
      if (style === "highlight") wrapper.className = "highlight-mark";
      range.surroundContents(wrapper);
    } catch {
      document.execCommand(style === "highlight" ? "hiliteColor" : style, false, style === "highlight" ? "#fde047" : undefined);
    }
    setSelection(null);
  };

  const toggleHighlight = () => toggleMark("highlight");
  const toggleBold = () => toggleMark("bold");
  const toggleItalic = () => toggleMark("italic");

  const patchParagraph = (patch: Partial<ParagraphBlock>) => {
    if (!activeId) return;
    updateBlock(note.id, activeId, (block) => ("text" in block ? { ...block, ...patch } : block));
  };

  const cycleFont = () => {
    const next = activeParagraph?.font === "sans" ? "serif" : activeParagraph?.font === "serif" ? "mono" : "sans";
    patchParagraph({ font: next });
  };

  const cycleAlign = () => {
    const next =
      activeParagraph?.align === "left" ? "center" : activeParagraph?.align === "center" ? "justify" : "left";
    patchParagraph({ align: next });
  };

  const lastBlock = note.content[note.content.length - 1];
  const showContinue = !lastBlock || lastBlock.kind !== "paragraph" || Boolean(lastBlock.text);

  /**
   * 410 path: the note can be deleted from another surface while this editor
   * is open. Never save over a deleted note silently - show the dialog.
   */
  const safeUpdate = (patch: Parameters<typeof updateNote>[1]) => {
    try {
      updateNote(note.id, patch);
    } catch (error) {
      if (error instanceof NoteDeletedError) {
        setDeletedDialog(true);
        return;
      }
      throw error;
    }
  };

  /* ---------- AI actions (Edge Function; the key never ships in the app) ---------- */

  const notice = (message: string) => {
    setAiNotice(message);
    window.setTimeout(() => setAiNotice((current) => (current === message ? null : current)), 4000);
  };

  /** Everything the model may look at: title plus editable block text. */
  const noteText = () => {
    const body = note.content.map(blockText).filter(Boolean).join(" ").trim();
    return [note.title, body].filter(Boolean).join("\n").trim();
  };

  const heuristicSummary = (text: string) =>
    text
      .split(/(?<=[.!?])\s+/)
      .slice(0, 2)
      .join(" ")
      .slice(0, 220) || "Nothing written yet - add a few lines and summarize again.";

  const aiFailure = (error: unknown, fallback: string) => {
    if (error instanceof AiUnavailableError) return `${error.message}. ${fallback}`;
    return `AI request failed. ${fallback}`;
  };

  const runAiSummary = async () => {
    const text = note.content.map(blockText).filter(Boolean).join(" ").trim();
    let summary = heuristicSummary(text);
    setAiBusy("summary");
    try {
      const result = await summarizeNote(noteText());
      if (result.text.trim()) summary = result.text.trim();
    } catch (error) {
      notice(aiFailure(error, "Inserted a local summary instead."));
    } finally {
      setAiBusy(null);
    }
    safeUpdate({ ai_summary: summary });
    insertAfterActive({
      id: uid("block"),
      kind: "quote",
      text: summary === heuristicSummary("") ? summary : `Summary: ${summary}`,
    });
  };

  const runAiTitle = async () => {
    if (!noteText()) {
      notice("Write something first, then ask AI for a title.");
      return;
    }
    setAiBusy("title");
    try {
      const result = await suggestTitle(noteText());
      const title = result.text.trim().slice(0, 120);
      if (title) safeUpdate({ title });
      else notice("AI returned an empty title.");
    } catch (error) {
      notice(aiFailure(error, "Title unchanged."));
    } finally {
      setAiBusy(null);
    }
  };

  const runAiCategory = async () => {
    if (categories.length === 0) {
      notice("Create a category first, then AI can pick one.");
      return;
    }
    setAiBusy("category");
    try {
      const result = await suggestCategory(
        noteText(),
        categories.map((category) => category.name),
      );
      const match = categories.find(
        (category) => category.name.toLowerCase() === (result.category ?? "").trim().toLowerCase(),
      );
      if (match) safeUpdate({ category_id: match.id });
      else notice("AI found no matching category.");
    } catch (error) {
      notice(aiFailure(error, "Category unchanged."));
    } finally {
      setAiBusy(null);
    }
  };

  return (
    <main
      data-selecting={selection ? "true" : "false"}
      data-page-theme={note.color_theme}
      style={{ backgroundColor: note.color_theme, ["--page-theme" as string]: note.color_theme }}
      className="min-h-dvh bg-card-cream text-ink md:py-6"
    >
      <div
        data-ruled={ruled ? "true" : undefined}
        className="relative mx-auto flex min-h-dvh w-full max-w-3xl flex-col rounded-none bg-card-cream px-5 pb-44 pt-4 md:min-h-[calc(100dvh-3rem)] md:rounded-sheet md:border md:border-ink/10 md:px-8 md:pb-48"
        style={{
          backgroundColor: note.color_theme,
          // Selection box takes the note page colour (#36).
          ["--selection-bg" as string]: `color-mix(in srgb, ${note.color_theme} 86%, #1a1a1a)`,
          // Ruled paper: one line per body line box (16px * 1.55 ≈ 25px).
          ...(ruled
            ? {
                backgroundImage:
                  "repeating-linear-gradient(to bottom, transparent 0, transparent 24px, rgba(20,20,20,0.09) 24px, rgba(20,20,20,0.09) 25px)",
              }
            : null),
        }}
      >
        <header className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() =>
              note.parent_collection_id
                ? router.push(`/notes?id=${note.parent_collection_id}`)
                : router.push("/")
            }
            aria-label="Back"
            className="grid size-11 shrink-0 place-items-center rounded-full glass-pill text-ink transition active:scale-95"
          >
            <ChevronLeft size={20} />
          </button>

          <div className="flex min-w-0 items-center gap-2.5">
            {sharedPeople.length > 0 ? (
              <>
                <span className="whitespace-nowrap text-[10px] font-medium leading-tight text-ink-soft">
                  Shared to
                </span>
                <AvatarStack people={sharedPeople} />
              </>
            ) : null}
            <button
              type="button"
              onClick={() =>
                note.parent_collection_id
                  ? router.push(`/notes?id=${note.parent_collection_id}`)
                  : router.push("/")
              }
              aria-label="Done - save and go back"
              className="grid size-11 shrink-0 place-items-center rounded-full bg-ink text-card-cream transition active:scale-95"
            >
              <Check size={18} strokeWidth={2.8} />
            </button>
            <div className="relative">
              <button
                type="button"
                onClick={() => setPaletteOpen((open) => !open)}
                aria-label="Note colour"
                aria-expanded={paletteOpen}
                className="grid size-11 shrink-0 place-items-center rounded-full glass-pill text-ink transition active:scale-95"
              >
                <Palette size={18} />
              </button>
              {paletteOpen ? (
                <div className="pop-in absolute right-0 top-12 z-30 w-52 rounded-2xl border border-ink/10 glass-panel p-3 shadow-card">
                  <div className="flex flex-wrap gap-2">
                    {NOTE_COLORS.map((color) => (
                      <button
                        key={color}
                        type="button"
                        aria-label={`Set note colour ${color}`}
                        aria-pressed={note.color_theme === color}
                        onClick={() => {
                          safeUpdate({ color_theme: color });
                          setPaletteOpen(false);
                        }}
                        className="size-8 rounded-full border border-ink/15 transition active:scale-90"
                        style={{ backgroundColor: color }}
                      />
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => setWheelOpen((open) => !open)}
                    aria-expanded={wheelOpen}
                    className="mt-3 w-full rounded-full border border-ink/15 px-3 py-1.5 text-[11px] font-semibold text-ink-soft transition active:scale-95"
                  >
                    {wheelOpen ? "Hide colour wheel" : "Any colour…"}
                  </button>
                  {wheelOpen ? (
                    <div className="mt-3">
                      <ColorWheel
                        value={note.color_theme}
                        onChange={(hex) => safeUpdate({ color_theme: hex })}
                        onPick={() => setPaletteOpen(false)}
                        size={128}
                      />
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>
            <button
              type="button"
              onClick={toggleRuled}
              aria-label="Ruled paper"
              aria-pressed={ruled}
              className={
                ruled
                  ? "grid size-11 shrink-0 place-items-center rounded-full bg-ink text-card-cream transition active:scale-95"
                  : "grid size-11 shrink-0 place-items-center rounded-full glass-pill text-ink transition active:scale-95"
              }
            >
              <Ruler size={18} />
            </button>
            <button
              type="button"
              onClick={() => setDraftsOpen(true)}
              aria-label="Drafts"
              className="grid size-11 shrink-0 place-items-center rounded-full glass-pill text-ink transition active:scale-95"
            >
              <History size={18} />
            </button>
            <button
              type="button"
              onClick={() => setShareOpen(true)}
              aria-label="Share or export note"
              className="grid size-11 shrink-0 place-items-center rounded-full glass-pill text-ink transition active:scale-95"
            >
              <ShareIcon size={18} />
            </button>
          </div>
        </header>

        <div className="blurable relative mt-7" data-active="false">
          <textarea
            ref={titleRef}
            value={note.title}
            rows={1}
            onChange={(event) => safeUpdate({ title: event.target.value })}
            onFocus={() => setSelection(null)}
            placeholder="Untitled Note"
            aria-label="Note title"
            className="w-full resize-none border-none bg-transparent pr-10 text-[38px] font-normal leading-[1.1] tracking-[-0.02em] text-ink outline-none placeholder:text-ink/35"
          />
          {presence[0] ? (
            <span
              className="presence-pin absolute right-1 top-1 grid size-8 place-items-center rounded-full border-2 border-card-cream text-[10px] font-bold text-ink"
              style={{ backgroundColor: presence[0].avatar_color }}
              title={`${presence[0].full_name} is here`}
            >
              {presence[0].full_name
                .split(" ")
                .map((part) => part[0])
                .slice(0, 2)
                .join("")}
            </span>
          ) : null}
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              aria-pressed={note.is_favorite}
              aria-label={note.is_favorite ? "Remove from important" : "Mark note as important"}
              onClick={() => {
                void commitHaptic();
                safeUpdate({ is_favorite: !note.is_favorite });
              }}
              className={
                note.is_favorite
                  ? "flex items-center gap-1.5 rounded-full border border-ink bg-ink px-3 py-1.5 text-[11px] font-medium text-card-cream transition active:scale-95"
                  : "flex items-center gap-1.5 rounded-full border border-ink/10 bg-white/40 px-3 py-1.5 text-[11px] font-medium text-ink-soft transition active:scale-95"
              }
            >
              <Heart size={13} fill={note.is_favorite ? "currentColor" : "none"} />
              {note.is_favorite ? "Important" : "Mark important"}
            </button>
            {(
              [
                { key: "title", label: "AI title", icon: Sparkles, run: runAiTitle },
                { key: "category", label: "AI category", icon: Tag, run: runAiCategory },
              ] as const
            ).map((action) => (
              <button
                key={action.key}
                type="button"
                onClick={() => void action.run()}
                disabled={aiBusy !== null}
                aria-label={`AI: ${action.key === "title" ? "suggest title" : "suggest category"}`}
                className="flex items-center gap-1.5 rounded-full border border-ink/10 bg-white/40 px-3 py-1.5 text-[11px] font-medium text-ink-soft transition active:scale-95 disabled:opacity-50"
              >
                {aiBusy === action.key ? (
                  <Loader2 size={13} className="animate-spin" />
                ) : (
                  <action.icon size={13} />
                )}
                {action.label}
              </button>
            ))}
            {aiNotice ? (
              <span role="status" className="text-[11px] text-ink-soft">
                {aiNotice}
              </span>
            ) : null}
            <button
              type="button"
              onClick={removeNote}
              aria-label="Delete note"
              className="flex items-center gap-1.5 rounded-full border border-[#B3261E]/25 bg-white/40 px-3 py-1.5 text-[11px] font-medium text-[#B3261E] transition active:scale-95"
            >
              <Trash2 size={13} />
              Delete
            </button>
          </div>
        </div>

        <div
          className="mt-4 flex flex-col"
          data-page-direction={pageDirection}
          onTouchStart={(event) => {
            const target = event.target as HTMLElement;
            if (target.closest("svg, input, textarea, [data-editable], button")) return;
            pageSwipeRef.current = { x: event.touches[0].clientX, y: event.touches[0].clientY };
          }}
          onTouchEnd={(event) => {
            const start = pageSwipeRef.current;
            pageSwipeRef.current = null;
            if (!start || !paged) return;
            const touch = event.changedTouches[0];
            const dx = touch.clientX - start.x;
            const dy = touch.clientY - start.y;
            if (Math.abs(dx) < 64 || Math.abs(dy) > Math.abs(dx) * 0.8) return;
            if (dx < 0) goToPage(pageIndex + 1);
            else goToPage(pageIndex - 1);
          }}
        >
          <div
            key={paged ? `page-${pageIndex}` : "page-single"}
            className={paged ? (pageDirection === 1 ? "page-slide-next flex flex-col" : "page-slide-prev flex flex-col") : "flex flex-col"}
          >
            {page.map((block) => (
              <BlockView
                key={block.id}
                note={note}
                block={block}
                presence={presenceByBlock[block.id] ?? []}
                active={block.id === activeId}
                onFocusBlock={(id) => setActiveBlockId(id)}
                onSelectBlock={setSelection}
                isLast={block.id === page[page.length - 1]?.id}
              />
            ))}
          </div>

          {paged ? (
            <div className="mt-5 flex items-center justify-center gap-3" role="group" aria-label="Note pages">
              <button
                type="button"
                aria-label="Previous page"
                disabled={pageIndex === 0}
                onClick={() => goToPage(pageIndex - 1)}
                className="grid size-8 place-items-center rounded-full bg-white/40 text-ink transition active:scale-90 disabled:opacity-30"
              >
                <ChevronLeft size={16} />
              </button>
              <span className="flex items-center gap-1.5">
                {pages.map((_, index) => (
                  <button
                    key={index}
                    type="button"
                    aria-label={`Go to page ${index + 1}`}
                    aria-current={index === pageIndex}
                    onClick={() => goToPage(index)}
                    className={
                      index === pageIndex
                        ? "h-1.5 w-5 rounded-full bg-ink transition-all"
                        : "h-1.5 w-1.5 rounded-full bg-ink/25 transition-all"
                    }
                  />
                ))}
              </span>
              <span className="text-[11px] font-semibold tabular-nums text-ink-soft">
                {pageIndex + 1} / {pages.length}
              </span>
              <button
                type="button"
                aria-label="Next page"
                disabled={pageIndex === pages.length - 1}
                onClick={() => goToPage(pageIndex + 1)}
                className="grid size-8 place-items-center rounded-full bg-white/40 text-ink transition active:scale-90 disabled:opacity-30"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          ) : null}

          {showContinue && (!paged || pageIndex === pages.length - 1) ? (
            <button
              type="button"
              onClick={appendParagraph}
              className="mt-1 w-fit py-1.5 text-left text-[15px] text-ink-soft/60 transition hover:text-ink-soft"
            >
              → Tap here to continue
            </button>
          ) : null}
        </div>
      </div>

      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(event) => {
          void onPickImage(event.target.files?.[0]);
          event.target.value = "";
        }}
      />

      {selection ? (
        <SelectionToolbar
          rect={selection.rect}
          onCut={cutSelection}
          onCopy={copySelection}
          onDuplicate={duplicateSelection}
        />
      ) : null}

      {selection ? (
        <FormatBar
          font={activeParagraph?.font}
          align={activeParagraph?.align}
          size={activeParagraph?.size}
          highlighted={highlighted}
          bold={bold}
          italic={italic}
          onCycleFont={cycleFont}
          onCycleAlign={cycleAlign}
          onSize={(size) => patchParagraph({ size })}
          onToggleHighlight={toggleHighlight}
          onToggleBold={toggleBold}
          onToggleItalic={toggleItalic}
        />
      ) : (
        <div className="fixed inset-x-0 bottom-0 z-20 flex justify-center pb-[max(18px,env(safe-area-inset-bottom))]">
          <InlineToolPill
            onInsert={onInsert}
            onCamera={() => fileRef.current?.click()}
            onDraw={onDraw}
            onList={onList}
          />
        </div>
      )}

      <ShareSheet open={shareOpen} onClose={() => setShareOpen(false)} note={note} />
      <DraftsSheet
        open={draftsOpen}
        noteId={note.id}
        onClose={() => setDraftsOpen(false)}
        onRestore={(draft) => safeUpdate({ title: draft.title, content: draft.content })}
      />

      {(deletedDialog || note.deleted_at) && !deletingRef.current ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 px-6 backdrop-blur-sm">
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="deleted-note-title"
            className="w-full max-w-sm rounded-sheet border border-ink/10 bg-card-cream p-5 text-ink shadow-sheet"
          >
            <h2 id="deleted-note-title" className="text-lg font-semibold">
              This note was deleted
            </h2>
            <p className="mt-1 text-sm text-ink-soft">
              Your changes weren&apos;t saved. Undo the delete to keep editing, or discard them.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setDeletedDialog(false);
                  router.push("/");
                }}
                className="rounded-full px-4 py-2 text-sm font-medium text-ink-soft transition hover:bg-black/5"
              >
                Discard my changes
              </button>
              <button
                type="button"
                autoFocus
                onClick={() => {
                  try {
                    restoreNote(note.id);
                    setDeletedDialog(false);
                  } catch {
                    // Purged in the meantime: nothing to restore.
                    router.push("/");
                  }
                }}
                className="rounded-full bg-ink px-4 py-2 text-sm font-semibold text-card-cream transition active:scale-95"
              >
                Undo
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </main>
  );
}
