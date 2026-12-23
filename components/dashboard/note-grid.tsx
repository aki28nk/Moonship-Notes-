"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Sparkles, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef } from "react";
import { tapHaptic } from "@/lib/native/haptics";
import { useNotes } from "@/lib/store";
import type { Note, ViewMode } from "@/lib/types";
import { cn, relativeTime } from "@/lib/utils";
import { CollectionCard } from "./collection-card";
import { FavoriteButton } from "./favorite-button";
import { NoteCard } from "./note-card";
import { playSnapDelete } from "./snap-delete";

/** #52: notes as an AI-chat thread - each note slides in from the left like a message. */
function ChatNoteRow({ note, index }: { note: Note; index: number }) {
  const router = useRouter();
  const { deleteNote } = useNotes();
  const rowRef = useRef<HTMLDivElement>(null);
  const snappingRef = useRef(false);

  const open = () => router.push(`/notes?id=${note.id}`);

  const snap = (event: React.MouseEvent) => {
    event.stopPropagation();
    if (snappingRef.current) return;
    snappingRef.current = true;
    void tapHaptic();
    const element = rowRef.current;
    const rect = element?.getBoundingClientRect();
    if (!element || !rect) {
      deleteNote(note.id);
      return;
    }
    playSnapDelete({
      rect,
      source: element,
      fallbackColor: "#1c1c1f",
      onDeleted: () => deleteNote(note.id),
    });
  };

  const snippet = note.content
    .map((block) => {
      if ("text" in block) return block.text;
      if (block.kind === "checklist") return block.items.map((item) => item.text).join(" · ");
      if (block.kind === "image") return block.caption ?? "";
      return "";
    })
    .filter(Boolean)
    .join(" ");

  return (
    <motion.div
      layout
      initial={{ opacity: 0, x: -22 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 18, transition: { duration: 0.16 } }}
      transition={{ type: "spring", stiffness: 380, damping: 30, delay: Math.min(index, 8) * 0.035 }}
      className="flex w-full items-end gap-2"
    >
      {note.note_type === "image" && note.cover_image_url ? (
        // #4: image notes show their picture in the mini row, not a plain dot.
        <img
          src={note.cover_image_url}
          alt=""
          aria-hidden
          className="mb-4 size-8 shrink-0 rounded-full border border-ink/10 object-cover"
          draggable={false}
        />
      ) : (
        <span
          aria-hidden
          className="mb-4 grid size-8 shrink-0 place-items-center rounded-full text-[11px] font-bold text-ink"
          style={{ backgroundColor: note.color_theme }}
        >
          {note.emoji_badge ?? <Sparkles size={13} />}
        </span>
      )}
      <div className="min-w-0 flex-1">
        <div
          ref={rowRef}
          role="button"
          tabIndex={0}
          onClick={open}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              open();
            }
          }}
          className={cn(
            "group relative cursor-pointer overflow-hidden rounded-[18px] rounded-bl-[6px] border border-hairline bg-surface px-4 py-3 text-chalk transition",
            "hover:border-[#3a3a3f] active:scale-[0.99]",
          )}
        >
          <div className="flex items-start justify-between gap-3">
            <p className="min-w-0 flex-1 truncate text-[15px] font-medium">{note.title}</p>
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                aria-label={`Delete note ${note.title}`}
                onClick={snap}
                className="grid size-7 place-items-center rounded-full text-muted transition hover:bg-white/10 hover:text-chalk active:scale-90"
              >
                <Trash2 size={13} />
              </button>
              <FavoriteButton
                noteId={note.id}
                favorite={note.is_favorite}
                className="border-white/15 bg-white/5 text-chalk"
              />
            </div>
          </div>
          {snippet ? (
            <p className="mt-0.5 line-clamp-2 text-[13px] leading-snug text-muted">{snippet}</p>
          ) : null}
          <p className="mt-1.5 text-[10px] font-medium uppercase tracking-[0.08em] text-muted/70">
            {note.note_type === "collection" ? "Collection" : note.note_type} · {relativeTime(note.updated_at)}
          </p>
        </div>
      </div>
    </motion.div>
  );
}

export function NoteGridSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-3 px-5 pb-40 md:grid-cols-3 lg:grid-cols-4">
      <div className="skeleton col-span-2 h-[92px] rounded-card" />
      <div className="skeleton h-[172px] rounded-card" />
      <div className="skeleton h-[172px] rounded-card" />
      <div className="skeleton h-[172px] rounded-card" />
      <div className="skeleton h-[172px] rounded-card" />
    </div>
  );
}

interface NoteGridProps {
  notes: Note[];
  viewMode: ViewMode;
  emptyTitle?: string;
  emptyHint?: string;
}

export function NoteGrid({
  notes,
  viewMode,
  emptyTitle = "Nothing here yet",
  emptyHint = "Tap + to write a note, or pick another filter.",
}: NoteGridProps) {
  return (
    <motion.div
      layout
      className={cn(
        viewMode === "grid"
          ? "grid grid-cols-2 items-start gap-3 px-5 pb-40 md:grid-cols-3 lg:grid-cols-4 md:gap-4"
          : "flex flex-col gap-3 px-4 pb-40 md:mx-auto md:max-w-2xl",
      )}
    >
      <AnimatePresence initial={false} mode="popLayout">
        {notes.map((note, index) => {
          const fullSpan = viewMode === "grid" && note.note_type === "collection";
          return (
            <motion.div
              key={note.id}
              layout
              initial={viewMode === "list" ? { opacity: 0, x: -22 } : { opacity: 0, scale: 0.96 }}
              animate={viewMode === "list" ? { opacity: 1, x: 0 } : { opacity: 1, scale: 1 }}
              exit={viewMode === "list" ? { opacity: 0, x: 18 } : { opacity: 0, scale: 0.96 }}
              transition={{ type: "spring", stiffness: 420, damping: 34 }}
              className={cn(fullSpan && "col-span-2")}
            >
              {viewMode === "grid" ? (
                note.note_type === "collection" ? (
                  <CollectionCard note={note} />
                ) : (
                  <NoteCard note={note} />
                )
              ) : (
                <ChatNoteRow note={note} index={index} />
              )}
            </motion.div>
          );
        })}
      </AnimatePresence>

      {notes.length === 0 ? (
        <div className="col-span-2 flex flex-col items-center gap-2 rounded-card border border-dashed border-hairline px-6 py-12 text-center md:col-span-3 lg:col-span-4">
          <p className="text-[15px] font-medium text-chalk">{emptyTitle}</p>
          <p className="text-sm text-muted">{emptyHint}</p>
        </div>
      ) : null}
    </motion.div>
  );
}
