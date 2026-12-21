"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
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
  const { lastDeletedNote, restoreNote, dismissUndo } = useNotes();
  // Which note's purge message is showing - keyed by id so a new delete resets it.
  const [purgedFor, setPurgedFor] = useState<string | null>(null);
  const noteId = lastDeletedNote?.id ?? null;
  const purged = noteId !== null && purgedFor === noteId;
  // Fresh value for stale closures: an exiting snackbar must not undo the
  // note that became the stack top after it was dismissed.
  const topIdRef = useRef<string | null>(noteId);
  topIdRef.current = noteId;

  useEffect(() => {
    if (!noteId) return;
    const timer = window.setTimeout(
      () => dismissUndo(noteId),
      purged ? PURGED_MESSAGE_MS : UNDO_WINDOW_MS,
    );
    return () => window.clearTimeout(timer);
  }, [noteId, purged, dismissUndo]);

  /**
   * Restore by id, not by popping the stack: during the exit animation the
   * displayed snackbar may already be stale, and a blind pop would restore
   * whatever note is on top now.
   */
  const onUndo = () => {
    if (!noteId || topIdRef.current !== noteId) return;
    try {
      restoreNote(noteId);
    } catch (error) {
      if (error instanceof NotePurgedError) {
        setPurgedFor(noteId);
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
