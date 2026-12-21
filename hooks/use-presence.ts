"use client";

import { useEffect, useMemo, useState } from "react";
import type { Presence } from "@/lib/types";

const PEOPLE = [
  { user_id: "u-maya", full_name: "Maya Chen", avatar_color: "#E67550" },
  { user_id: "u-jonas", full_name: "Jonas Weber", avatar_color: "#9EC5E5" },
  { user_id: "u-priya", full_name: "Priya Nair", avatar_color: "#B8E068" },
];

/**
 * Live collaborator presence for a note. Local mode cycles mock collaborators
 * across blocks; when Supabase is configured this is the hook the realtime
 * channel plugs into (Ultron's backend slice owns the channel shape).
 */
export function usePresence(noteId: string, blockIds: string[]): Presence[] {
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (blockIds.length === 0) return;
    const timer = window.setInterval(() => setTick((value) => value + 1), 4200);
    return () => window.clearInterval(timer);
  }, [blockIds.length]);

  return useMemo(() => {
    if (!noteId || blockIds.length === 0) return [];
    return PEOPLE.map((person, index) => ({
      ...person,
      block_id: blockIds[(tick + index * 2) % blockIds.length] ?? null,
      updated_at: Date.now(),
    }));
  }, [noteId, blockIds, tick]);
}
