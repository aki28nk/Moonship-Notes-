"use client";

import { uuid } from "@/lib/utils";

/**
 * Real accounts without a server. The APK has no API server and no Supabase
 * project, so accounts live on the device: a Gmail address (or any email),
 * a password hashed with PBKDF2-SHA256 through WebCrypto, a profile and a
 * per-account notes store. Signing in as another account switches the notes.
 *
 * This is a real sign-in experience, but it is device-local: notes do not
 * sync between phones. Google sign-in (Supabase) stays available for that.
 */

export interface LocalAccount {
  id: string;
  email: string;
  fullName: string;
  username: string | null;
  avatarUrl: string | null;
  salt: string;
  hash: string;
  createdAt: string;
}

const ACCOUNTS_KEY = "moonship:accounts-v1";
const SESSION_KEY = "moonship:session-v1";
const ITERATIONS = 150_000;

function loadAccounts(): LocalAccount[] {
  try {
    const raw = window.localStorage.getItem(ACCOUNTS_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed)
      ? parsed.filter(
          (entry): entry is LocalAccount =>
            Boolean(entry) &&
            typeof (entry as LocalAccount).id === "string" &&
            typeof (entry as LocalAccount).email === "string" &&
            typeof (entry as LocalAccount).hash === "string",
        )
      : [];
  } catch {
    return [];
  }
}

function saveAccounts(accounts: LocalAccount[]): void {
  window.localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
}

function randomSalt(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function hashPassword(password: string, salt: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: new TextEncoder().encode(salt), iterations: ITERATIONS },
    key,
    256,
  );
  return Array.from(new Uint8Array(bits), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

const normalizeEmail = (email: string) => email.trim().toLowerCase();

export function currentLocalAccount(): LocalAccount | null {
  try {
    const id = window.localStorage.getItem(SESSION_KEY);
    if (!id) return null;
    return loadAccounts().find((account) => account.id === id) ?? null;
  } catch {
    return null;
  }
}

export async function signUpLocal(
  email: string,
  password: string,
  fullName?: string,
): Promise<LocalAccount> {
  const clean = normalizeEmail(email);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) throw new Error("Enter a valid email address");
  if (password.length < 6) throw new Error("Password must be at least 6 characters");
  const accounts = loadAccounts();
  if (accounts.some((account) => account.email === clean)) {
    throw new Error("An account with that email already exists on this device - sign in instead");
  }
  const salt = randomSalt();
  const hash = await hashPassword(password, salt);
  const account: LocalAccount = {
    id: uuid(),
    email: clean,
    fullName: fullName?.trim() || clean.split("@")[0],
    username: null,
    avatarUrl: null,
    salt,
    hash,
    createdAt: new Date().toISOString(),
  };
  saveAccounts([...accounts, account]);
  window.localStorage.setItem(SESSION_KEY, account.id);
  return account;
}

export async function signInLocal(email: string, password: string): Promise<LocalAccount> {
  const clean = normalizeEmail(email);
  const account = loadAccounts().find((entry) => entry.email === clean);
  if (!account) throw new Error("No account with that email on this device");
  const hash = await hashPassword(password, account.salt);
  if (hash !== account.hash) throw new Error("Wrong password");
  window.localStorage.setItem(SESSION_KEY, account.id);
  return account;
}

export function signOutLocal(): void {
  try {
    window.localStorage.removeItem(SESSION_KEY);
  } catch {
    // ignore
  }
}

export function updateLocalAccount(
  id: string,
  patch: Partial<Pick<LocalAccount, "fullName" | "username" | "avatarUrl">>,
): LocalAccount | null {
  const accounts = loadAccounts();
  const index = accounts.findIndex((account) => account.id === id);
  if (index === -1) return null;
  const next = { ...accounts[index], ...patch };
  accounts[index] = next;
  saveAccounts(accounts);
  return next;
}

/** Every account on this device, for the "switch account" list. */
export function listLocalAccounts(): Array<Pick<LocalAccount, "id" | "email" | "fullName" | "avatarUrl">> {
  return loadAccounts().map(({ id, email, fullName, avatarUrl }) => ({ id, email, fullName, avatarUrl }));
}
