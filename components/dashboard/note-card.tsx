"use client";

import { Check, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef } from "react";
import { tapHaptic } from "@/lib/native/haptics";
import { useNotes } from "@/lib/store";
import type { ChecklistBlock, Note } from "@/lib/types";
import { cn, relativeTime } from "@/lib/utils";
import { FavoriteButton } from "./favorite-button";
import { playSnapDelete } from "./snap-delete";

export function NoteCard({ note }: { note: Note }) {
  const router = useRouter();
  const { toggleChecklistItem, deleteNote } = useNotes();
  const cardRef = useRef<HTMLDivElement>(null);
  const snappingRef = useRef(false);

  // #22: zoom out + blur -> dust -> trash can pops up, swallows the dust,
  // closes its lid and goes back down, while the Undo snackbar is showing.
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
      fallbackColor: note.color_theme,
      onDeleted: () => deleteNote(note.id),
    });
  };

  const checklist = note.content.find(
    (block): block is ChecklistBlock => block.kind === "checklist",
  );
  const snippet = note.content
    .map((block) => {
      if ("text" in block) return block.text;
      if (block.kind === "checklist") return block.items.map((item) => item.text).join(" · ");
      if (block.kind === "image") return block.caption ?? "";
      return "";
    })
    .filter(Boolean)
    .join(" ");

  const isImage = note.note_type === "image" && Boolean(note.cover_image_url);

  const open = () => router.push(`/notes?id=${note.id}`);

  return (
    <div
      ref={cardRef}
      role="button"
      tabIndex={0}
      aria-label={`Open note ${note.title}`}
      onClick={open}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          open();
        }
      }}
      style={{ backgroundColor: note.color_theme }}
      className={cn(
        "note-lift group relative flex min-h-[172px] cursor-pointer flex-col overflow-hidden rounded-card p-4 text-ink shadow-card",
        "transition-transform duration-200 active:scale-[0.985] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white",
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <h3 className="line-clamp-2 pr-1 text-[18px] font-semibold leading-[1.2]">{note.title}</h3>
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            aria-label={`Delete note ${note.title}`}
            onClick={snap}
            className="grid size-7 place-items-center rounded-full bg-black/5 text-ink/45 transition hover:bg-black/10 hover:text-ink active:scale-90"
          >
            <Trash2 size={13} />
          </button>
          <FavoriteButton noteId={note.id} favorite={note.is_favorite} />
        </div>
      </div>

      {checklist ? (
        <ul className="mt-3 flex flex-col gap-2">
          {checklist.items.slice(0, 4).map((item) => (
            <li key={item.id}>
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  toggleChecklistItem(note.id, checklist.id, item.id);
                }}
                className="flex w-full items-center gap-2 text-left"
              >
                <span
                  className={cn(
                    "grid size-[18px] shrink-0 place-items-center rounded-full border-[1.5px] border-ink transition-colors",
                    item.done && "bg-ink",
                  )}
                  aria-hidden
                >
                  {item.done ? <Check size={11} strokeWidth={3.2} className="text-white" /> : null}
                </span>
                <span
                  className={cn(
                    "text-[14px] leading-tight",
                    item.done ? "text-ink-done line-through" : "text-ink",
                  )}
                >
                  {item.text}
                </span>
              </button>
            </li>
          ))}
          {checklist.items.length > 4 ? (
            <li className="text-[12px] text-ink-soft">+{checklist.items.length - 4} more</li>
          ) : null}
        </ul>
      ) : isImage ? (
        <p className="mt-1 text-[11px] font-medium text-ink-solar">
          Edited {relativeTime(note.updated_at)}
        </p>
      ) : (
        <p className="mt-2 line-clamp-3 text-[14px] leading-[1.5] text-ink/70">{snippet || "Empty note"}</p>
      )}

      {isImage ? (
        <img
          src={note.cover_image_url as string}
          alt=""
          className="mt-auto -mx-4 -mb-4 h-[118px] w-[calc(100%_+_2rem)] object-cover"
          draggable={false}
        />
      ) : (
        <div className="mt-auto flex items-center justify-between pt-3 text-[11px] font-medium">
          <span className="text-ink/55">Updated {relativeTime(note.updated_at)}</span>
          {note.emoji_badge ? <span aria-hidden className="text-sm">{note.emoji_badge}</span> : null}
        </div>
      )}
    </div>
  );
}
