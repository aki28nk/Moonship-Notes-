import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import type { Profile } from "../types";
import { getDb } from "./db";

export const SESSION_COOKIE = "moonship_session";
const SESSION_DAYS = 30;

export interface ProfileRow {
  id: string;
  email: string;
  password_hash: string;
  full_name: string;
  username: string | null;
  avatar_url: string | null;
  created_at: string;
}

export const publicProfile = (row: ProfileRow): Profile => ({
  id: row.id,
  email: row.email,
  full_name: row.full_name,
  username: row.username,
  avatar_url: row.avatar_url,
  created_at: row.created_at,
});

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `scrypt:${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [scheme, salt, hash] = stored.split(":");
  if (scheme !== "scrypt" || !salt || !hash) return false;
  const expected = Buffer.from(hash, "hex");
  const actual = scryptSync(password, salt, expected.length);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

const tokenHash = (token: string): string => createHash("sha256").update(token).digest("hex");

/** Create a session row and set the httpOnly cookie. Route handlers only. */
export async function createSession(userId: string): Promise<void> {
  const db = getDb();
  const token = randomBytes(32).toString("base64url");
  const now = new Date();
  const expires = new Date(now.getTime() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  db.prepare("insert into sessions (token_hash, user_id, expires_at, created_at) values (?, ?, ?, ?)").run(
    tokenHash(token),
    userId,
    expires.toISOString(),
    now.toISOString(),
  );
  // Opportunistic cleanup of expired sessions.
  db.prepare("delete from sessions where expires_at < ?").run(now.toISOString());

  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires,
  });
}

export async function destroySession(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) {
    getDb().prepare("delete from sessions where token_hash = ?").run(tokenHash(token));
  }
  jar.delete(SESSION_COOKIE);
}

/** The signed-in user for this request, or null. */
export async function currentUser(): Promise<Profile | null> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const db = getDb();
  const row = db
    .prepare(
      `select p.* from sessions s join profiles p on p.id = s.user_id
       where s.token_hash = ? and s.expires_at > ?`,
    )
    .get(tokenHash(token), new Date().toISOString()) as unknown as ProfileRow | undefined;
  return row ? publicProfile(row) : null;
}

export async function findProfileByEmail(email: string): Promise<ProfileRow | null> {
  const row = getDb()
    .prepare("select * from profiles where email = ?")
    .get(email.trim().toLowerCase()) as unknown as ProfileRow | undefined;
  return row ?? null;
}

export async function findProfileById(id: string): Promise<ProfileRow | null> {
  const row = getDb().prepare("select * from profiles where id = ?").get(id) as unknown as
    | ProfileRow
    | undefined;
  return row ?? null;
}

// ---- tiny in-memory brute-force guard --------------------------------------

type Attempt = { count: number; resetAt: number };
const attempts: Map<string, Attempt> = ((
  globalThis as typeof globalThis & { __moonshipAttempts?: Map<string, Attempt> }
).__moonshipAttempts ??= new Map());

export function tooManyAttempts(key: string): boolean {
  const entry = attempts.get(key);
  if (!entry) return false;
  if (entry.resetAt < Date.now()) {
    attempts.delete(key);
    return false;
  }
  return entry.count >= 10;
}

export function recordFailedAttempt(key: string): void {
  const now = Date.now();
  const entry = attempts.get(key);
  if (!entry || entry.resetAt < now) {
    attempts.set(key, { count: 1, resetAt: now + 5 * 60_000 });
    return;
  }
  entry.count += 1;
}

export function clearAttempts(key: string): void {
  attempts.delete(key);
}
