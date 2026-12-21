"use client";

import { ChevronLeft, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { CollectionCard } from "@/components/dashboard/collection-card";
import { NoteCard } from "@/components/dashboard/note-card";
import { useNotes } from "@/lib/store";
import type { Note } from "@/lib/types";

export function CollectionView({ note }: { note: Note }) {
  const router = useRouter();
  const { childNotes, createNote, restoreNote } = useNotes();
  const children = childNotes(note.id);

  // A collection can be soft-deleted while it is open (or opened from a stale
  // link). Its children are deleted with it, so every mutator would throw:
  // show the 410 state instead.
  if (note.deleted_at) {
    return (
      <main className="grid min-h-dvh place-items-center bg-card-cream px-6 text-center text-ink">
        <div>
          <p className="text-4xl" aria-hidden>
            🗑️
          </p>
          <h1 className="mt-3 text-2xl font-semibold">This collection was deleted</h1>
          <p className="mt-1 text-sm text-ink-soft">
            Undo the delete to keep working in it, or go back.
          </p>
          <div className="mt-5 flex justify-center gap-2">
            <button
              type="button"
              onClick={() => router.push("/")}
              className="rounded-full px-4 py-2.5 text-sm font-medium text-ink-soft transition hover:bg-black/5"
            >
              Back to notes
            </button>
            <button
              type="button"
              onClick={() => {
                try {
                  restoreNote(note.id);
                } catch {
                  router.push("/");
                }
              }}
              className="rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-card-cream transition active:scale-95"
            >
              Undo
            </button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-dvh bg-card-cream text-ink">
      <div className="mx-auto w-full max-w-3xl px-5 pb-24 pt-4">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => router.push("/")}
            aria-label="Back to notes"
            className="grid size-11 place-items-center rounded-full bg-[#E8DFC6] text-ink transition active:scale-95"
          >
            <ChevronLeft size={20} />
          </button>
          <button
            type="button"
            onClick={() => {
              const created = createNote({
                parentCollectionId: note.id,
                categoryId: note.category_id,
                title: "Untitled Note",
              });
              router.push(`/notes?id=${created.id}`);
            }}
            className="flex items-center gap-1.5 rounded-full bg-ink px-4 py-2.5 text-[13px] font-semibold text-card-cream transition active:scale-95"
          >
            <Plus size={15} /> New note
          </button>
        </div>

        <div className="mb-6 mt-6 flex items-center gap-4">
          <span className="grid size-16 place-items-center rounded-full bg-white/55 text-3xl" aria-hidden>
            {note.emoji_badge ?? "📁"}
          </span>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-soft">
              {children.length} {children.length === 1 ? "Note" : "Notes"} · Collection
            </p>
            <h1 className="text-[34px] font-semibold leading-tight tracking-[-0.03em]">{note.title}</h1>
          </div>
        </div>

        {children.length === 0 ? (
          <div className="rounded-card border border-dashed border-ink/20 px-6 py-14 text-center">
            <p className="text-[15px] font-medium">This collection is empty</p>
            <p className="mt-1 text-sm text-ink-soft">Tap “New note” to put the first note inside.</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
            {children.map((child) =>
              child.note_type === "collection" ? (
                <div key={child.id} className="col-span-2">
                  <CollectionCard note={child} />
                </div>
              ) : (
                <NoteCard key={child.id} note={child} />
              ),
            )}
          </div>
        )}
      </div>
    </main>
  );
}
