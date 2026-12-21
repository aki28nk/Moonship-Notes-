import { getDb } from "@/lib/server/db";
import { fail, json } from "@/lib/server/http";
import { noteFromRow, type NoteRow, type ShareLinkRow } from "@/lib/server/notes";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Public read of a note through its token - no session required. */
export async function GET(_request: Request, context: { params: Promise<{ token: string }> }) {
  const { token } = await context.params;
  if (!token || token.length > 200) return fail(404, "Share link not found");

  const link = getDb()
    .prepare("select * from share_links where token = ?")
    .get(token) as unknown as ShareLinkRow | undefined;
  if (!link) return fail(404, "This share link is invalid");
  if (link.expires_at && Date.parse(link.expires_at) < Date.now()) {
    return fail(410, "This share link has expired");
  }

  const note = getDb()
    .prepare("select * from notes where id = ? and deleted_at is null")
    .get(link.note_id) as unknown as NoteRow | undefined;
  if (!note) return fail(404, "This note is no longer available");

  return json({ note: noteFromRow(note), role: link.role });
}
