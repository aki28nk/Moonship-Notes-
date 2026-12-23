"use client";

import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef } from "react";
import { tapHaptic } from "@/lib/native/haptics";
import { useNotes } from "@/lib/store";
import type { Note } from "@/lib/types";
import { FavoriteButton } from "./favorite-button";
import { playSnapDelete } from "./snap-delete";

export function CollectionCard({ note }: { note: Note }) {
  const router = useRouter();
  const { childNotes, deleteNote } = useNotes();
  const count = childNotes(note.id).length;
  const cardRef = useRef<HTMLDivElement>(null);
  const snappingRef = useRef(false);

  const open = () => router.push(`/notes?id=${note.id}`);

  const snap = (event: React.MouseEvent) => {
    event.stopPropagation();
    if (snappingRef.current) return;
    snappingRef.current = true;
    void tapHaptic();
    const element = cardRef.current;
    const rect = element?.getBoundingClientRect();
    if (!element || !rect) {
      deleteNote(note.id);
      return;
    }
    playSnapDelete({
      rect,
      source: element,
      fallbackColor: "#F5EED8",
      onDeleted: () => deleteNote(note.id),
    });
  };

  return (
    <div
      ref={cardRef}
      role="button"
      tabIndex={0}
      aria-label={`Open collection ${note.title}`}
      onClick={open}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          open();
        }
      }}
      style={{ backgroundColor: note.color_theme }}
      className="flex cursor-pointer items-center gap-4 rounded-card p-4 text-ink shadow-card transition-transform duration-200 active:scale-[0.99] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
    >
      <span className="grid size-12 shrink-0 place-items-center rounded-full bg-white/60 text-2xl" aria-hidden>
        {note.emoji_badge ?? "📁"}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-semibold uppercase tracking-[0.09em] text-ink-soft">
          {count} {count === 1 ? "Note" : "Notes"}
        </p>
        <h3 className="truncate text-xl font-bold leading-tight">{note.title}</h3>
      </div>
      <div className="flex shrink-0 items-center gap-1">
        <button
          type="button"
          aria-label={`Delete collection ${note.title}`}
          onClick={snap}
          className="grid size-7 place-items-center rounded-full bg-black/5 text-ink/45 transition hover:bg-black/10 hover:text-ink active:scale-90"
        >
          <Trash2 size={13} />
        </button>
        <FavoriteButton noteId={note.id} favorite={note.is_favorite} />
      </div>
    </div>
  );
}
