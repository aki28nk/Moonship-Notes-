import type { Profile } from "../types";
import { ApiError, api } from "./repository";

/** The signed-in profile, or null when the cookie session is missing/expired. */
export async function currentProfile(): Promise<Profile | null> {
  try {
    const data = await api<{ profile: Profile } | null>("/api/auth/me");
    return data?.profile ?? null;
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return null;
    throw error;
  }
}

export async function signInWithEmail(email: string, password: string): Promise<Profile> {
  const data = await api<{ profile: Profile }>("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
  return data.profile;
}

/** Registers and signs in immediately. Returns false: no email confirmation step. */
export async function signUpWithEmail(email: string, password: string): Promise<boolean> {
  await api<{ profile: Profile }>("/api/auth/register", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
  return false;
}

export async function signOutOfSupabase(): Promise<void> {
  await api("/api/auth/logout", { method: "POST" });
}

export async function isUsernameAvailable(username: string): Promise<boolean> {
  const data = await api<{ available: boolean }>(
    `/api/usernames/check?username=${encodeURIComponent(username)}`,
  );
  return data.available;
}

export async function saveProfile(
  _userId: string,
  input: { full_name: string; username: string; avatar_url: string | null },
): Promise<Profile> {
  const data = await api<{ profile: Profile }>("/api/profile", {
    method: "PATCH",
    body: JSON.stringify(input),
  });
  return data.profile;
}

export async function uploadAvatar(_userId: string, file: File): Promise<string> {
  const form = new FormData();
  form.append("file", file);
  const data = await api<{ url: string }>("/api/profile/avatar", { method: "POST", body: form });
  return data.url;
}
