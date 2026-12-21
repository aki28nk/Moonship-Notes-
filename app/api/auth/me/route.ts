import { currentUser } from "@/lib/server/auth";
import { fail, json } from "@/lib/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const profile = await currentUser();
  if (!profile) return fail(401, "Not signed in");
  return json({ profile });
}
