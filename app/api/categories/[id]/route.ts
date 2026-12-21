import { currentUser } from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";
import { crossOrigin, fail, json } from "@/lib/server/http";

export const runtime = "nodejs";

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  if (crossOrigin(request)) return fail(403, "Cross-origin request blocked");
  const me = await currentUser();
  if (!me) return fail(401, "Not signed in");
  const { id } = await context.params;
  const result = getDb().prepare("delete from categories where id = ? and user_id = ?").run(id, me.id);
  if (Number(result.changes) === 0) return fail(404, "Category not found");
  return json({ ok: true });
}
