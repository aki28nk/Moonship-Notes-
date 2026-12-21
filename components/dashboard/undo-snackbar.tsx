"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useState } from "react";
import { NotePurgedError, useNotes } from "@/lib/store";

/** Material-style undo window. Librarian's brief: 5s is the common default. */
export const UNDO_WINDOW_MS = 5000;
const PURGED_MESSAGE_MS = 2500;

/**
 * Undo snackbar for soft deletes.
 *
 * - The 5s window belongs to the most recent delete; a new delete resets it.
 * - Undo pops the LIFO stack in the store.
 * - Undo on a note that was purged in the meantime swaps the action for
 *   "Note no longer recoverable" instead of leaving a dead Undo button.
 */
export function UndoSnackbar() {
  const { lastDeletedNote, undoDelete, dismissUndo } = useNotes();
  const [purged, setPurged] = useState(false);
  const noteId = lastDeletedNote?.id ?? null;

  useEffect(() => {
    if (!noteId) return;
    setPurged(false);
    const timer = window.setTimeout(() => dismissUndo(noteId), UNDO_WINDOW_MS);
    return () => window.clearTimeout(timer);
  }, [noteId, dismissUndo]);

  useEffect(() => {
    if (!purged || !noteId) return;
    const timer = window.setTimeout(() => dismissUndo(noteId), PURGED_MESSAGE_MS);
    return () => window.clearTimeout(timer);
  }, [purged, noteId, dismissUndo]);

  const onUndo = () => {
    try {
      undoDelete();
    } catch (error) {
      if (error instanceof NotePurgedError) {
        setPurged(true);
        return;
      }
      throw error;
    }
  };

  return (
    <AnimatePresence>
      {noteId ? (
        <motion.div
          key={noteId}
          role="status"
          aria-live="polite"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 12 }}
          transition={{ type: "spring", stiffness: 420, damping: 34 }}
          className="fixed inset-x-0 bottom-28 z-40 mx-auto flex w-fit max-w-[calc(100vw-2.5rem)] items-center gap-4 rounded-full border border-white/10 bg-[#1c1c1f]/95 px-4 py-2 text-[13px] font-medium text-white shadow-dock backdrop-blur"
        >
          <span className="truncate">{purged ? "Note no longer recoverable" : "Note deleted"}</span>
          {purged ? null : (
            <button
              type="button"
              onClick={onUndo}
              className="shrink-0 rounded-full px-2 py-1 -mx-1 font-semibold uppercase tracking-wide text-[#F8D856] transition hover:bg-white/10 active:scale-95"
            >
              Undo
            </button>
          )}
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
