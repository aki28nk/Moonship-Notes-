import {
  clearAttempts,
  createSession,
  findProfileByEmail,
  publicProfile,
  recordFailedAttempt,
  tooManyAttempts,
  verifyPassword,
} from "@/lib/server/auth";
import { crossOrigin, fail, json, readJson } from "@/lib/server/http";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (crossOrigin(request)) return fail(403, "Cross-origin request blocked");
  const body = await readJson<{ email?: string; password?: string }>(request);
  const email = body?.email?.trim().toLowerCase() ?? "";
  const password = body?.password ?? "";
  const key = `login:${email}:${request.headers.get("x-forwarded-for") ?? "local"}`;

  if (tooManyAttempts(key)) return fail(429, "Too many attempts. Try again in a few minutes.");
  if (!email || !password) return fail(400, "Email and password are required");

  const row = await findProfileByEmail(email);
  if (!row || !verifyPassword(password, row.password_hash)) {
    recordFailedAttempt(key);
    return fail(401, "Email or password is incorrect");
  }

  clearAttempts(key);
  await createSession(row.id);
  return json({ profile: publicProfile(row) });
}
