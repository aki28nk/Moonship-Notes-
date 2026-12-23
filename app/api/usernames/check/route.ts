import { currentUser } from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";
import { fail, json } from "@/lib/server/http";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const me = await currentUser();
  if (!me) return fail(401, "Not signed in");
  const username = new URL(request.url).searchParams.get("username")?.toLowerCase() ?? "";
  if (!/^[a-z0-9_]{3,20}$/.test(username)) return json({ available: false });
  const row = getDb()
    .prepare("select id, full_name, username, avatar_url from profiles where username = ?")
    .get(username) as unknown as
    | { id: string; full_name: string; username: string; avatar_url: string | null }
    | undefined;
  if (!row) return json({ available: true, found: null });
  if (row.id === me.id) return json({ available: false, found: null, isMe: true });
  return json({
    available: false,
    found: { username: row.username, full_name: row.full_name, avatar_url: row.avatar_url },
  });
}
