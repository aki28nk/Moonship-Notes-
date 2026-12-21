import { currentUser } from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";
import { crossOrigin, fail, json } from "@/lib/server/http";

export const runtime = "nodejs";

type Context = { params: Promise<{ id: string }> };

export async function DELETE(request: Request, context: Context) {
  if (crossOrigin(request)) return fail(403, "Cross-origin request blocked");
  const me = await currentUser();
  if (!me) return fail(401, "Not signed in");
  const { id } = await context.params;
  const link = getDb()
    .prepare("select note_id from share_links where id = ?")
    .get(id) as unknown as { note_id: string } | undefined;
  if (!link) return fail(404, "Share link not found");
  const note = getDb()
    .prepare("select owner_id from notes where id = ?")
    .get(link.note_id) as unknown as { owner_id: string } | undefined;
  if (note?.owner_id !== me.id) return fail(403, "Only the owner can delete share links");
  getDb().prepare("delete from share_links where id = ?").run(id);
  return json({ ok: true });
}
