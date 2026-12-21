import { currentUser } from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";
import { crossOrigin, fail, json, readJson } from "@/lib/server/http";
import { noteAccess } from "@/lib/server/notes";

export const runtime = "nodejs";

type Context = { params: Promise<{ id: string; collaboratorId: string }> };

export async function PATCH(request: Request, context: Context) {
  if (crossOrigin(request)) return fail(403, "Cross-origin request blocked");
  const me = await currentUser();
  if (!me) return fail(401, "Not signed in");
  const { id, collaboratorId } = await context.params;
  const access = noteAccess(id, me.id);
  if (!access) return fail(404, "Note not found");
  if (access.role !== "owner") return fail(403, "Only the owner can change roles");

  const body = await readJson<{ role?: "viewer" | "editor" }>(request);
  const role = body?.role === "viewer" ? "viewer" : body?.role === "editor" ? "editor" : null;
  if (!role) return fail(400, "Role must be viewer or editor");
  const result = getDb()
    .prepare("update note_collaborators set role = ? where id = ? and note_id = ?")
    .run(role, collaboratorId, id);
  if (Number(result.changes) === 0) return fail(404, "Collaborator not found");
  return json({ ok: true });
}

export async function DELETE(request: Request, context: Context) {
  if (crossOrigin(request)) return fail(403, "Cross-origin request blocked");
  const me = await currentUser();
  if (!me) return fail(401, "Not signed in");
  const { id, collaboratorId } = await context.params;
  const access = noteAccess(id, me.id);
  if (!access) return fail(404, "Note not found");

  const target = getDb()
    .prepare("select user_id from note_collaborators where id = ? and note_id = ?")
    .get(collaboratorId, id) as unknown as { user_id: string } | undefined;
  if (!target) return fail(404, "Collaborator not found");
  if (access.role !== "owner" && target.user_id !== me.id) {
    return fail(403, "Only the owner can remove collaborators");
  }

  getDb().prepare("delete from note_collaborators where id = ?").run(collaboratorId);
  return json({ ok: true });
}
