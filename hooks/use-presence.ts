"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { getSupabaseClient } from "@/lib/supabase/client";
import {
  joinNotePresence,
  type NotesClient,
  type PresenceSession,
} from "@/lib/supabase/notes-repository";
import type { Presence } from "@/lib/types";

const PEOPLE = [
  { user_id: "u-maya", full_name: "Maya Chen", avatar_color: "#E67550" },
  { user_id: "u-jonas", full_name: "Jonas Weber", avatar_color: "#9EC5E5" },
  { user_id: "u-priya", full_name: "Priya Nair", avatar_color: "#B8E068" },
];

/**
 * Live collaborator presence for a note. When Supabase is configured and the
 * user has a session this joins the realtime presence channel (Ultron's
 * joinNotePresence); otherwise it cycles mock collaborators for the local demo.
 */
export function usePresence(
  noteId: string,
  blockIds: string[],
  activeBlockId: string | null = null,
): Presence[] {
  const [live, setLive] = useState<Presence[] | null>(null);
  const [remote, setRemote] = useState(false);
  const [tick, setTick] = useState(0);
  const sessionRef = useRef<PresenceSession | null>(null);

  useEffect(() => {
    const client = getSupabaseClient() as NotesClient | null;
    if (!client) return;

    let cancelled = false;
    let session: PresenceSession | null = null;

    const setup = async () => {
      const { data } = await client.auth.getUser();
      const user = data.user;
      if (!user || cancelled || session) return;
      session = joinNotePresence(
        client,
        noteId,
        {
          id: user.id,
          full_name:
            (user.user_metadata as { full_name?: string } | null)?.full_name ?? "Guest",
          avatar_color: "#F8D856",
        },
        (users) => {
          if (!cancelled) setLive(users.filter((person) => person.user_id !== user.id));
        },
      );
      sessionRef.current = session;
      setRemote(true);
    };

    void setup();
    const { data: authListener } = client.auth.onAuthStateChange((_event, authSession) => {
      if (authSession?.user) void setup();
    });

    return () => {
      cancelled = true;
      setRemote(false);
      setLive(null);
      authListener.subscription.unsubscribe();
      void session?.leave();
      if (sessionRef.current === session) sessionRef.current = null;
    };
  }, [noteId]);

  useEffect(() => {
    void sessionRef.current?.trackBlock(activeBlockId);
  }, [activeBlockId]);

  useEffect(() => {
    if (blockIds.length === 0) return;
    const timer = window.setInterval(() => setTick((value) => value + 1), 4200);
    return () => window.clearInterval(timer);
  }, [blockIds.length]);

  return useMemo(() => {
    if (remote) return live ?? [];
    if (!noteId || blockIds.length === 0) return [];
    return PEOPLE.map((person, index) => ({
      ...person,
      block_id: blockIds[(tick + index * 2) % blockIds.length] ?? null,
      updated_at: Date.now(),
    }));
  }, [remote, live, noteId, blockIds, tick]);
}
