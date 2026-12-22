"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useNotes } from "@/lib/store";
import type { Note, ViewMode } from "@/lib/types";
import { cn, relativeTime } from "@/lib/utils";
import { CollectionCard } from "./collection-card";
import { FavoriteButton } from "./favorite-button";
import { NoteCard } from "./note-card";

function NoteRow({ note }: { note: Note }) {
  const router = useRouter();
  const { deleteNote } = useNotes();
  const [snapping, setSnapping] = useState(false);
  const snap = (event: React.MouseEvent) => {
    event.stopPropagation();
    if (snapping) return;
    setSnapping(true);
    window.setTimeout(() => deleteNote(note.id), 420);
  };
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => router.push(`/notes?id=${note.id}`)}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          router.push(`/notes?id=${note.id}`);
        }
      }}
      className={cn(
        "relative flex cursor-pointer items-center gap-3 overflow-hidden rounded-2xl border border-hairline bg-surface p-3 text-white transition hover:border-[#3a3a3f]",
        snapping && "note-snapping",
      )}
    >
      <span
        className="size-9 shrink-0 rounded-xl"
        style={{ backgroundColor: note.color_theme }}
        aria-hidden
      />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] font-medium">{note.title}</p>
        <p className="truncate text-xs text-muted">
          {note.note_type === "collection" ? "Collection" : note.note_type} · {relativeTime(note.updated_at)}
        </p>
      </div>
      <button
        type="button"
        aria-label={`Delete note ${note.title}`}
        disabled={snapping}
        onClick={snap}
        className="grid size-8 shrink-0 place-items-center rounded-full text-muted transition hover:bg-white/10 hover:text-white"
      >
        <Trash2 size={14} />
      </button>
      <FavoriteButton
        noteId={note.id}
        favorite={note.is_favorite}
        className="border-white/15 bg-white/5 text-white"
      />
      {snapping ? (
        <>
          <span className="dust-layer" aria-hidden />
          <span className="absolute inset-0 z-10 grid place-items-center" aria-hidden>
            <span className="trash-pop grid size-9 place-items-center rounded-full bg-ink text-card-cream shadow-card">
              <Trash2 size={15} />
            </span>
          </span>
        </>
      ) : null}
    </div>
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
          : "flex flex-col gap-2 px-5 pb-40 md:mx-auto md:max-w-2xl",
      )}
    >
      <AnimatePresence initial={false} mode="popLayout">
        {notes.map((note) => {
          const fullSpan = viewMode === "grid" && note.note_type === "collection";
          return (
            <motion.div
              key={note.id}
              layout
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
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
                <NoteRow note={note} />
              )}
            </motion.div>
          );
        })}
      </AnimatePresence>

      {notes.length === 0 ? (
        <div className="col-span-2 flex flex-col items-center gap-2 rounded-card border border-dashed border-hairline px-6 py-12 text-center md:col-span-3 lg:col-span-4">
          <p className="text-[15px] font-medium text-white">{emptyTitle}</p>
          <p className="text-sm text-muted">{emptyHint}</p>
        </div>
      ) : null}
    </motion.div>
  );
}
