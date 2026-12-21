"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { getSupabaseClient } from "@/lib/supabase/client";
import {
  joinNotePresence,
  type NotesClient,
  type PresenceSession,
} from "@/lib/supabase/notes-repository";
import type { Presence } from "@/lib/types";

/**
 * Live collaborator presence for a note. Joins the realtime presence channel
 * when Supabase is configured and the user has a session; otherwise it stays
 * empty (no mock collaborators).
 */
export function usePresence(
  noteId: string,
  blockIds: string[],
  activeBlockId: string | null = null,
): Presence[] {
  const [live, setLive] = useState<Presence[] | null>(null);
  const [remote, setRemote] = useState(false);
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

  return useMemo(() => (remote ? live ?? [] : []), [remote, live]);
}
