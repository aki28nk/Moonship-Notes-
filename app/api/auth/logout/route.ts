import { destroySession } from "@/lib/server/auth";
import { fail, json } from "@/lib/server/http";

export const runtime = "nodejs";

export async function POST() {
  try {
    await destroySession();
    return json({ ok: true });
  } catch {
    return fail(500, "Could not sign out");
  }
}
