import { currentUser } from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";
import { crossOrigin, fail, json, readJson } from "@/lib/server/http";
import type { ProfileRow } from "@/lib/server/auth";
import { publicProfile } from "@/lib/server/auth";

export const runtime = "nodejs";

interface ProfileBody {
  full_name?: string;
  username?: string;
  avatar_url?: string | null;
}

export async function PATCH(request: Request) {
  if (crossOrigin(request)) return fail(403, "Cross-origin request blocked");
  const me = await currentUser();
  if (!me) return fail(401, "Not signed in");
  const body = await readJson<ProfileBody>(request);
  if (!body) return fail(400, "Invalid request body");

  const fullName = typeof body.full_name === "string" ? body.full_name.trim().slice(0, 80) : me.full_name;
  if (!fullName) return fail(400, "Display name is required");

  let username = typeof body.username === "string" ? body.username.trim().toLowerCase() : me.username;
  if (username !== null && username !== undefined && username !== "") {
    if (!/^[a-z0-9_]{3,20}$/.test(username)) {
      return fail(400, "Username must be 3-20 characters: letters, numbers or underscore");
    }
  } else {
    username = null;
  }

  const avatarUrl =
    body.avatar_url === null || typeof body.avatar_url === "string" ? body.avatar_url : me.avatar_url;

  try {
    getDb()
      .prepare("update profiles set full_name = ?, username = ?, avatar_url = ? where id = ?")
      .run(fullName, username, avatarUrl, me.id);
  } catch {
    return fail(409, "That username is already taken");
  }

  const row = getDb().prepare("select * from profiles where id = ?").get(me.id) as unknown as ProfileRow;
  return json({ profile: publicProfile(row) });
}
