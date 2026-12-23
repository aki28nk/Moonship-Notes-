"use client";

import { commitHaptic, tapHaptic } from "@/lib/native/haptics";

import { AnimatePresence, motion } from "framer-motion";
import { Check, FileText, FolderOpen, Image as ImageIcon, ListChecks, Mic, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useNotes } from "@/lib/store";
import type { NoteType } from "@/lib/types";
import { cn, uid } from "@/lib/utils";

interface CreateNoteSheetProps {
  open: boolean;
  onClose: () => void;
}

const NOTE_TYPES: Array<{ type: NoteType; label: string; icon: typeof FileText }> = [
  { type: "text", label: "Text", icon: FileText },
  { type: "checklist", label: "Checklist", icon: ListChecks },
  { type: "collection", label: "Collection", icon: FolderOpen },
  { type: "image", label: "Image", icon: ImageIcon },
  { type: "voice", label: "Voice", icon: Mic },
];

export function CreateNoteSheet({ open, onClose }: CreateNoteSheetProps) {
  const router = useRouter();
  const { categories, createNote, addBlock } = useNotes();
  const [noteType, setNoteType] = useState<NoteType>("text");
  const [categoryId, setCategoryId] = useState<string | null>(null);

  const create = () => {
    const note = createNote({ noteType, categoryId });
    if (noteType === "checklist") {
      addBlock(note.id, {
        id: uid("block"),
        kind: "checklist",
        items: [{ id: uid("item"), text: "", done: false }],
      });
    }
    onClose();
    router.push(`/notes?id=${note.id}`);
  };

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          className="fixed inset-0 z-50 flex items-end justify-center"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <button
            type="button"
            aria-label="Close new note"
            onClick={onClose}
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Create a note"
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", stiffness: 380, damping: 36 }}
            className="relative w-full max-w-md rounded-t-sheet border border-b-0 border-hairline bg-[#121214] px-4 pb-[max(16px,env(safe-area-inset-bottom))] pt-3 shadow-sheet"
          >
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-white/20" />
            <div className="mb-3 flex items-center justify-between px-1">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">New note</p>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="grid size-8 place-items-center rounded-full bg-white/10 text-white"
              >
                <X size={15} />
              </button>
            </div>

            <p className="mb-2 px-1 text-[13px] font-medium text-white/80">Type</p>
            <div className="grid grid-cols-5 gap-2" role="radiogroup" aria-label="Note type">
              {NOTE_TYPES.map(({ type, label, icon: Icon }) => {
                const active = noteType === type;
                return (
                  <button
                    key={type}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setNoteType(type)}
                    className={cn(
                      "flex flex-col items-center gap-1.5 rounded-2xl border px-1 py-3 text-[11px] font-medium transition",
                      active
                        ? "border-white bg-white/10 text-white"
                        : "border-white/10 text-muted hover:border-white/25 hover:text-white/80",
                    )}
                  >
                    <Icon size={18} />
                    {label}
                  </button>
                );
              })}
            </div>

            <p className="mb-2 mt-5 px-1 text-[13px] font-medium text-white/80">Category</p>
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Category">
              <button
                type="button"
                role="radio"
                aria-checked={categoryId === null}
                onClick={() => setCategoryId(null)}
                className={cn(
                  "rounded-full border px-3 py-1.5 text-[12px] font-medium transition",
                  categoryId === null
                    ? "border-white text-white"
                    : "border-white/10 text-muted hover:text-white/80",
                )}
              >
                None
              </button>
              {categories.map((category) => {
                const active = categoryId === category.id;
                return (
                  <button
                    key={category.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setCategoryId(category.id)}
                    className={cn(
                      "rounded-full border px-3 py-1.5 text-[12px] font-medium transition",
                      active
                        ? "border-white text-white"
                        : "border-white/10 text-muted hover:text-white/80",
                    )}
                  >
                    <span aria-hidden className="mr-1">
                      {category.emoji ?? "📝"}
                    </span>
                    {category.name}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => {
                void commitHaptic();
                create();
              }}
              className="mt-6 flex w-full items-center justify-center gap-2 rounded-full bg-white py-3 text-[14px] font-semibold text-black transition active:scale-[0.99]"
            >
              <Check size={16} strokeWidth={3} /> Create note
            </button>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
