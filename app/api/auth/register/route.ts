import { randomUUID } from "node:crypto";
import { createSession, findProfileByEmail, hashPassword, publicProfile } from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";
import { crossOrigin, fail, isEmail, json, readJson } from "@/lib/server/http";
import type { ProfileRow } from "@/lib/server/auth";

export const runtime = "nodejs";

interface RegisterBody {
  email?: string;
  password?: string;
  fullName?: string;
}

export async function POST(request: Request) {
  if (crossOrigin(request)) return fail(403, "Cross-origin request blocked");
  const body = await readJson<RegisterBody>(request);
  const email = body?.email?.trim().toLowerCase();
  const password = body?.password ?? "";

  if (!isEmail(email)) return fail(400, "Enter a valid email address");
  if (password.length < 8) return fail(400, "Password must be at least 8 characters");
  if (await findProfileByEmail(email)) return fail(409, "An account with that email already exists");

  const id = randomUUID();
  const fullName = body?.fullName?.trim().slice(0, 80) || email.split("@")[0];
  const createdAt = new Date().toISOString();

  try {
    getDb()
      .prepare(
        "insert into profiles (id, email, password_hash, full_name, username, avatar_url, created_at) values (?, ?, ?, ?, null, null, ?)",
      )
      .run(id, email, hashPassword(password), fullName, createdAt);
  } catch {
    return fail(409, "An account with that email already exists");
  }

  const row = (await findProfileByEmail(email)) as ProfileRow;
  await createSession(row.id);
  return json({ profile: publicProfile(row) }, 201);
}
