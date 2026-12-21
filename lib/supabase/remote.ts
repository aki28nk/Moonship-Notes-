import type { Profile } from "../types";
import { getSupabaseClient } from "./client";
import {
  createNotesRepository,
  type NotesClient,
  type NotesRepository,
} from "./notes-repository";

export interface RemoteBridge {
  client: NotesClient;
  repository: NotesRepository;
  profile: Profile;
  userId: string;
}

/**
 * Connect the UI to the Supabase backend for the current signed-in user.
 * Returns null (and the store stays on-device) when Supabase is not
 * configured, there is no session, or the network is down. Auth itself is
 * handled by the auth gate, not here.
 */
export async function connectRemote(): Promise<RemoteBridge | null> {
  const client = getSupabaseClient() as NotesClient | null;
  if (!client) return null;

  const current = await client.auth.getUser();
  const user = current.data.user;
  if (!user) return null;

  const { data: row } = await client.from("profiles").select("*").eq("id", user.id).maybeSingle();
  const metadata = (user.user_metadata ?? {}) as { full_name?: string; name?: string };

  const profile: Profile = {
    id: user.id,
    email: row?.email ?? user.email ?? `${user.id}@local`,
    full_name: row?.full_name ?? metadata.full_name ?? metadata.name ?? "Moonship user",
    username: row?.username ?? null,
    avatar_url: row?.avatar_url ?? null,
    created_at: row?.created_at ?? new Date().toISOString(),
  };

  return {
    client,
    repository: createNotesRepository(client),
    profile,
    userId: user.id,
  };
}
