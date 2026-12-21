import { currentUser } from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";
import { crossOrigin, fail, json } from "@/lib/server/http";
import { noteAccess } from "@/lib/server/notes";

export const runtime = "nodejs";

type Context = { params: Promise<{ id: string; linkId: string }> };

export async function DELETE(request: Request, context: Context) {
  if (crossOrigin(request)) return fail(403, "Cross-origin request blocked");
  const me = await currentUser();
  if (!me) return fail(401, "Not signed in");
  const { id, linkId } = await context.params;
  const access = noteAccess(id, me.id);
  if (!access) return fail(404, "Note not found");
  if (access.role !== "owner") return fail(403, "Only the owner can delete share links");
  const result = getDb().prepare("delete from share_links where id = ? and note_id = ?").run(linkId, id);
  if (Number(result.changes) === 0) return fail(404, "Share link not found");
  return json({ ok: true });
}
