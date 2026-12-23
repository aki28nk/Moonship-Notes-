import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";

/**
 * Supabase connection. The build can bring the values (NEXT_PUBLIC_*), and the
 * user can also connect a project at runtime from the app's settings - useful
 * for the APK, which is built without any Supabase keys. Runtime values are
 * kept on the device only.
 */

const OVERRIDE_URL_KEY = "moonship:supabase-url";
const OVERRIDE_KEY_KEY = "moonship:supabase-anon-key";

function runtimeValue(key: string): string {
  if (typeof window === "undefined") return "";
  try {
    return window.localStorage.getItem(key)?.trim() ?? "";
  } catch {
    return "";
  }
}

function supabaseUrl(): string {
  return process.env.NEXT_PUBLIC_SUPABASE_URL || runtimeValue(OVERRIDE_URL_KEY);
}

function supabaseAnonKey(): string {
  return process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || runtimeValue(OVERRIDE_KEY_KEY);
}

let client: SupabaseClient<Database> | null = null;
let clientSignature = "";

export function isSupabaseConfigured(): boolean {
  return Boolean(supabaseUrl() && supabaseAnonKey());
}

/**
 * Browser Supabase client (cookie-based auth via @supabase/ssr). Returns null
 * until a Supabase URL / anon key is available, so the UI can run against the
 * local repository in the meantime.
 */
export function getSupabaseClient(): SupabaseClient<Database> | null {
  if (!isSupabaseConfigured()) return null;
  const signature = `${supabaseUrl()}|${supabaseAnonKey()}`;
  if (!client || signature !== clientSignature) {
    client = createBrowserClient<Database>(supabaseUrl(), supabaseAnonKey());
    clientSignature = signature;
  }
  return client;
}

/** Saves a Supabase connection on this device (or clears it with empty values). */
export function setSupabaseRuntimeConfig(url: string, anonKey: string): void {
  try {
    if (url.trim()) window.localStorage.setItem(OVERRIDE_URL_KEY, url.trim());
    else window.localStorage.removeItem(OVERRIDE_URL_KEY);
    if (anonKey.trim()) window.localStorage.setItem(OVERRIDE_KEY_KEY, anonKey.trim());
    else window.localStorage.removeItem(OVERRIDE_KEY_KEY);
  } catch {
    // Storage disabled: the connection only lasts for this session.
  }
  client = null;
  clientSignature = "";
}

/** Where the current connection comes from, for the settings UI. */
export function supabaseConfigSource(): "build" | "device" | "none" {
  if (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) return "build";
  if (runtimeValue(OVERRIDE_URL_KEY) && runtimeValue(OVERRIDE_KEY_KEY)) return "device";
  return "none";
}

export function supabaseRuntimeConfig(): { url: string; anonKey: string } {
  return { url: runtimeValue(OVERRIDE_URL_KEY), anonKey: runtimeValue(OVERRIDE_KEY_KEY) };
}
