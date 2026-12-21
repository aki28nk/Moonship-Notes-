"use client";

import { useRouter } from "next/navigation";
import { useNotes } from "@/lib/store";
import type { Note } from "@/lib/types";
import { FavoriteButton } from "./favorite-button";

export function CollectionCard({ note }: { note: Note }) {
  const router = useRouter();
  const { childNotes } = useNotes();
  const count = childNotes(note.id).length;

  const open = () => router.push(`/notes?id=${note.id}`);

  return (
    <div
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
      className="flex cursor-pointer items-center gap-4 rounded-card bg-card-cream p-4 text-ink shadow-card transition-transform duration-200 active:scale-[0.99] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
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
      <FavoriteButton noteId={note.id} favorite={note.is_favorite} />
    </div>
  );
}
