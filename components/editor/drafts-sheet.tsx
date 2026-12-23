"use client";

import { History, RotateCcw, Trash2 } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useState } from "react";
import { loadDrafts, removeDraft, type DraftSnapshot } from "@/lib/drafts";
import { commitHaptic, tapHaptic } from "@/lib/native/haptics";
import type { Block } from "@/lib/types";

interface DraftsSheetProps {
  open: boolean;
  noteId: string;
  onClose: () => void;
  onRestore: (draft: { title: string; content: Block[] }) => void;
}

function snippet(content: Block[]): string {
  return (
    content
      .map((block) => {
        if ("text" in block && typeof block.text === "string") return block.text;
        if (block.kind === "checklist") return block.items.map((item) => item.text).join(" · ");
        return "";
      })
      .filter(Boolean)
      .join(" ")
      .slice(0, 90) || "Empty draft"
  );
}

/** #7: the auto-draft menu - snapshots taken while you write. */
export function DraftsSheet({ open, noteId, onClose, onRestore }: DraftsSheetProps) {
  const [drafts, setDrafts] = useState<DraftSnapshot[]>([]);

  useEffect(() => {
    if (open) setDrafts(loadDrafts(noteId));
  }, [open, noteId]);

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[60] flex items-end justify-center bg-black/45 backdrop-blur-sm"
          onClick={onClose}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Drafts"
            initial={{ y: 60, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 60, opacity: 0 }}
            transition={{ type: "spring", stiffness: 360, damping: 32 }}
            onClick={(event) => event.stopPropagation()}
            className="relative w-full max-w-md rounded-t-sheet border border-b-0 border-ink/10 bg-card-cream px-4 pb-[max(20px,env(safe-area-inset-bottom))] pt-3 text-ink shadow-sheet"
          >
            <div className="mx-auto mb-2 h-1 w-10 rounded-full bg-ink/20" />
            <div className="flex items-center justify-between px-1">
              <h2 className="flex items-center gap-2 text-[16px] font-semibold">
                <History size={16} /> Drafts
              </h2>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close drafts"
                className="rounded-full px-2 py-1 text-[12px] font-medium text-ink-soft transition hover:bg-black/5"
              >
                Close
              </button>
            </div>
            <p className="px-1 pb-2 text-[11px] text-ink-soft">
              Automatic snapshots from this note, newest first. Restore one to roll back.
            </p>
            <ul className="flex max-h-[52dvh] flex-col gap-1.5 overflow-y-auto pb-1">
              {drafts.length === 0 ? (
                <li className="rounded-2xl border border-dashed border-ink/20 px-4 py-8 text-center text-[13px] text-ink-soft">
                  No drafts yet - they appear as you write.
                </li>
              ) : null}
              {drafts.map((draft) => (
                <li key={draft.id} className="rounded-2xl border border-ink/10 bg-white/45 px-3 py-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[11px] font-semibold tabular-nums text-ink-soft">
                      {new Date(draft.savedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} ·{" "}
                      {draft.title || "Untitled"}
                    </p>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        aria-label="Restore draft"
                        onClick={() => {
                          void commitHaptic();
                          onRestore({ title: draft.title, content: draft.content });
                          onClose();
                        }}
                        className="grid size-7 place-items-center rounded-full text-ink-soft transition hover:bg-black/5 hover:text-ink"
                      >
                        <RotateCcw size={13} />
                      </button>
                      <button
                        type="button"
                        aria-label="Delete draft"
                        onClick={() => {
                          void tapHaptic();
                          setDrafts(removeDraft(noteId, draft.id));
                        }}
                        className="grid size-7 place-items-center rounded-full text-ink-soft transition hover:bg-black/5 hover:text-[#B3261E]"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                  <p className="mt-0.5 line-clamp-2 text-[12px] leading-snug text-ink/70">{snippet(draft.content)}</p>
                </li>
              ))}
            </ul>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
