import { currentUser } from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";
import { fail, json } from "@/lib/server/http";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const me = await currentUser();
  if (!me) return fail(401, "Not signed in");
  const username = new URL(request.url).searchParams.get("username")?.toLowerCase() ?? "";
  if (!/^[a-z0-9_]{3,20}$/.test(username)) return json({ available: false });
  const row = getDb().prepare("select id from profiles where username = ?").get(username) as unknown as
    | { id: string }
    | undefined;
  return json({ available: !row || row.id === me.id });
}
