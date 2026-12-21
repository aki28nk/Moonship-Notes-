import { randomBytes, randomUUID } from "node:crypto";
import { currentUser } from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";
import { crossOrigin, fail, json, readJson } from "@/lib/server/http";
import { noteAccess, type ShareLinkRow } from "@/lib/server/notes";
import type { ShareLink } from "@/lib/supabase/notes-repository";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

const fromRow = (row: ShareLinkRow): ShareLink => ({
  id: row.id,
  note_id: row.note_id,
  token: row.token,
  role: row.role,
  expires_at: row.expires_at,
  created_at: row.created_at,
});

export async function GET(_request: Request, context: Context) {
  const me = await currentUser();
  if (!me) return fail(401, "Not signed in");
  const { id } = await context.params;
  const access = noteAccess(id, me.id);
  if (!access) return fail(404, "Note not found");
  if (access.role !== "owner") return fail(403, "Only the owner can manage share links");
  const rows = getDb()
    .prepare("select * from share_links where note_id = ? order by created_at desc")
    .all(id) as unknown as ShareLinkRow[];
  return json({ links: rows.map(fromRow) });
}

export async function POST(request: Request, context: Context) {
  if (crossOrigin(request)) return fail(403, "Cross-origin request blocked");
  const me = await currentUser();
  if (!me) return fail(401, "Not signed in");
  const { id } = await context.params;
  const access = noteAccess(id, me.id);
  if (!access) return fail(404, "Note not found");
  if (access.role !== "owner") return fail(403, "Only the owner can create share links");

  const body = await readJson<{ role?: "viewer" | "editor"; expiresAt?: string | null }>(request);
  const role = body?.role === "editor" ? "editor" : "viewer";
  const expiresAt =
    body?.expiresAt && !Number.isNaN(Date.parse(body.expiresAt)) ? new Date(body.expiresAt).toISOString() : null;
  const link: ShareLinkRow = {
    id: randomUUID(),
    note_id: id,
    token: randomBytes(24).toString("base64url"),
    role,
    expires_at: expiresAt,
    created_at: new Date().toISOString(),
  };
  getDb()
    .prepare("insert into share_links (id, note_id, token, role, expires_at, created_at) values (?, ?, ?, ?, ?, ?)")
    .run(link.id, link.note_id, link.token, link.role, link.expires_at, link.created_at);
  return json({ link: fromRow(link) }, 201);
}
