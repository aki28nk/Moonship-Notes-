"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useNotes } from "@/lib/store";
import type { Presence } from "@/lib/types";

const TTL_MS = 30_000;

/**
 * Live collaborator presence for a note over server-sent events. Each client
 * posts a heartbeat with the block it is editing; the stream lists everyone
 * active in the last 30s. No mock collaborators - an empty room is empty.
 */
export function usePresence(
  noteId: string,
  blockIds: string[],
  activeBlockId: string | null = null,
): Presence[] {
  const { profile } = useNotes();
  const [users, setUsers] = useState<Presence[]>([]);
  const activeRef = useRef<string | null>(activeBlockId);
  void blockIds;

  useEffect(() => {
    activeRef.current = activeBlockId;
  }, [activeBlockId]);

  useEffect(() => {
    let cancelled = false;

    const heartbeat = () => {
      if (cancelled) return;
      void fetch("/api/presence", {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ noteId, blockId: activeRef.current }),
      }).catch(() => {
        /* offline: the stream will retry */
      });
    };

    heartbeat();
    const beat = window.setInterval(heartbeat, 10_000);

    const source = new EventSource(`/api/presence?noteId=${encodeURIComponent(noteId)}`);
    source.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data) as { users?: Presence[] };
        const now = Date.now();
        setUsers(
          (data.users ?? []).filter(
            (person) => person.user_id !== profile.id && now - person.updated_at < TTL_MS,
          ),
        );
      } catch {
        /* ignore malformed frame */
      }
    };

    return () => {
      cancelled = true;
      window.clearInterval(beat);
      source.close();
      setUsers([]);
    };
  }, [noteId, profile.id]);

  return useMemo(() => users, [users]);
}
