import { currentUser } from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";
import { crossOrigin, fail, json, readJson } from "@/lib/server/http";

export const runtime = "nodejs";

type Context = { params: Promise<{ id: string }> };

interface CollaboratorRow {
  id: string;
  note_id: string;
  user_id: string;
  role: "viewer" | "editor";
}

function ownerOf(noteId: string, userId: string): boolean {
  const note = getDb().prepare("select owner_id from notes where id = ?").get(noteId) as unknown as
    | { owner_id: string }
    | undefined;
  return note?.owner_id === userId;
}

export async function PATCH(request: Request, context: Context) {
  if (crossOrigin(request)) return fail(403, "Cross-origin request blocked");
  const me = await currentUser();
  if (!me) return fail(401, "Not signed in");
  const { id } = await context.params;
  const row = getDb()
    .prepare("select * from note_collaborators where id = ?")
    .get(id) as unknown as CollaboratorRow | undefined;
  if (!row) return fail(404, "Collaborator not found");
  if (!ownerOf(row.note_id, me.id)) return fail(403, "Only the owner can change roles");

  const body = await readJson<{ role?: "viewer" | "editor" }>(request);
  const role = body?.role === "viewer" ? "viewer" : body?.role === "editor" ? "editor" : null;
  if (!role) return fail(400, "Role must be viewer or editor");
  getDb().prepare("update note_collaborators set role = ? where id = ?").run(role, id);
  return json({ ok: true });
}

export async function DELETE(request: Request, context: Context) {
  if (crossOrigin(request)) return fail(403, "Cross-origin request blocked");
  const me = await currentUser();
  if (!me) return fail(401, "Not signed in");
  const { id } = await context.params;
  const row = getDb()
    .prepare("select * from note_collaborators where id = ?")
    .get(id) as unknown as CollaboratorRow | undefined;
  if (!row) return fail(404, "Collaborator not found");
  if (!ownerOf(row.note_id, me.id) && row.user_id !== me.id) {
    return fail(403, "Only the owner can remove collaborators");
  }
  getDb().prepare("delete from note_collaborators where id = ?").run(id);
  return json({ ok: true });
}
