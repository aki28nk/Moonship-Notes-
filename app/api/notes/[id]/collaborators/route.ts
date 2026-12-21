import { randomUUID } from "node:crypto";
import { currentUser } from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";
import { crossOrigin, fail, json, isEmail, readJson } from "@/lib/server/http";
import { listCollaborators, noteAccess } from "@/lib/server/notes";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: Context) {
  const me = await currentUser();
  if (!me) return fail(401, "Not signed in");
  const { id } = await context.params;
  if (!noteAccess(id, me.id)) return fail(404, "Note not found");
  return json({ collaborators: listCollaborators(id) });
}

export async function POST(request: Request, context: Context) {
  if (crossOrigin(request)) return fail(403, "Cross-origin request blocked");
  const me = await currentUser();
  if (!me) return fail(401, "Not signed in");
  const { id } = await context.params;
  const access = noteAccess(id, me.id);
  if (!access) return fail(404, "Note not found");
  if (access.role !== "owner") return fail(403, "Only the owner can invite collaborators");

  const body = await readJson<{ email?: string; role?: "viewer" | "editor" }>(request);
  const email = body?.email?.trim().toLowerCase();
  const role = body?.role === "viewer" ? "viewer" : "editor";
  if (!isEmail(email)) return fail(400, "Enter a valid email address");

  const person = getDb()
    .prepare("select id from profiles where email = ?")
    .get(email) as unknown as { id: string } | undefined;
  if (!person) return fail(404, "No Moonship account uses that email yet");
  if (person.id === me.id) return fail(400, "You already own this note");

  const existing = getDb()
    .prepare("select id from note_collaborators where note_id = ? and user_id = ?")
    .get(id, person.id) as unknown as { id: string } | undefined;
  if (existing) {
    getDb().prepare("update note_collaborators set role = ? where id = ?").run(role, existing.id);
  } else {
    getDb()
      .prepare(
        "insert into note_collaborators (id, note_id, user_id, role, invited_by, created_at) values (?, ?, ?, ?, ?, ?)",
      )
      .run(randomUUID(), id, person.id, role, me.id, new Date().toISOString());
  }

  return json({ collaborators: listCollaborators(id) }, 201);
}
