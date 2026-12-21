import type { Profile } from "../types";
import { getSupabaseClient } from "./client";
import type { ProfileRow } from "./database.types";
import type { NotesClient } from "./notes-repository";

/** Supabase client or null while the app runs in local mode. */
export function getAuthClient(): NotesClient | null {
  return getSupabaseClient() as NotesClient | null;
}

export function profileFromRow(row: ProfileRow): Profile {
  return {
    id: row.id,
    email: row.email,
    full_name: row.full_name,
    username: row.username,
    avatar_url: row.avatar_url,
    created_at: row.created_at ?? new Date(0).toISOString(),
  };
}

export async function loadProfile(userId: string): Promise<Profile | null> {
  const client = getAuthClient();
  if (!client) return null;
  const { data, error } = await client.from("profiles").select("*").eq("id", userId).maybeSingle();
  if (error) throw error;
  return data ? profileFromRow(data) : null;
}

/**
 * Profile for a signed-in user. The `handle_new_user` trigger normally creates
 * it; this upserts as a fallback so the app still works on a project where the
 * migration's trigger is missing.
 */
export async function ensureProfile(user: {
  id: string;
  email?: string | null;
  user_metadata?: Record<string, unknown> | null;
}): Promise<Profile> {
  const existing = await loadProfile(user.id);
  if (existing) return existing;

  const client = getAuthClient();
  if (!client) throw new Error("Supabase is not configured");
  const metadata = user.user_metadata ?? {};
  const fullName =
    (typeof metadata.full_name === "string" && metadata.full_name) ||
    (typeof metadata.name === "string" && metadata.name) ||
    (user.email ? user.email.split("@")[0] : "Moonship user");

  const { data, error } = await client
    .from("profiles")
    .upsert({
      id: user.id,
      email: user.email ?? `${user.id}@local`,
      full_name: fullName,
      username: null,
      avatar_url: null,
    })
    .select()
    .single();
  if (error) throw error;
  return profileFromRow(data);
}

export async function signInWithEmail(email: string, password: string): Promise<void> {
  const client = getAuthClient();
  if (!client) throw new Error("Supabase is not configured");
  const { error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw error;
}

/** Returns true when Supabase wants the user to confirm their email first. */
export async function signUpWithEmail(email: string, password: string): Promise<boolean> {
  const client = getAuthClient();
  if (!client) throw new Error("Supabase is not configured");
  const { data, error } = await client.auth.signUp({ email, password });
  if (error) throw error;
  return !data.session;
}

export async function signOutOfSupabase(): Promise<void> {
  const client = getAuthClient();
  if (!client) return;
  const { error } = await client.auth.signOut();
  if (error) throw error;
}

/** True when the handle is free (or already belongs to this user). */
export async function isUsernameAvailable(username: string, userId: string): Promise<boolean> {
  const client = getAuthClient();
  if (!client) return true;
  const { data, error } = await client
    .from("profiles")
    .select("id")
    .eq("username", username)
    .maybeSingle();
  if (error) throw error;
  return !data || data.id === userId;
}

export async function saveProfile(
  userId: string,
  input: { full_name: string; username: string; avatar_url: string | null },
): Promise<Profile> {
  const client = getAuthClient();
  if (!client) throw new Error("Supabase is not configured");
  const { data, error } = await client
    .from("profiles")
    .update({
      full_name: input.full_name,
      username: input.username,
      avatar_url: input.avatar_url,
    })
    .eq("id", userId)
    .select()
    .single();
  if (error) throw error;
  return profileFromRow(data);
}

export async function uploadAvatar(userId: string, file: File): Promise<string> {
  const client = getAuthClient();
  if (!client) throw new Error("Supabase is not configured");
  const extension = file.name.split(".").pop()?.toLowerCase() || "png";
  const path = `${userId}/avatar-${Date.now()}.${extension}`;
  const { error } = await client.storage
    .from("avatars")
    .upload(path, file, { contentType: file.type, upsert: true });
  if (error) throw error;
  const { data } = client.storage.from("avatars").getPublicUrl(path);
  return data.publicUrl;
}
