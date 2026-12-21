import { currentUser } from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";
import { crossOrigin, fail, json } from "@/lib/server/http";
import { noteFromRow, type NoteRow } from "@/lib/server/notes";
import { organizeNote } from "@/lib/server/organize";
import type { Note } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

/** Bulk re-sort: categorise the signed-in user's notes, a few at a time. */
export async function POST(request: Request) {
  if (crossOrigin(request)) return fail(403, "Cross-origin request blocked");
  const me = await currentUser();
  if (!me) return fail(401, "Not signed in");

  const rows = getDb()
    .prepare("select * from notes where owner_id = ? and deleted_at is null order by updated_at desc")
    .all(me.id) as unknown as NoteRow[];

  const updated: Note[] = [];
  const BATCH = 3;
  for (let index = 0; index < rows.length; index += BATCH) {
    const results = await Promise.all(rows.slice(index, index + BATCH).map((row) => organizeNote(row)));
    for (const result of results) if (result) updated.push(result.note);
  }

  return json({
    updated: updated.length,
    notes: updated,
    provider: process.env.OPENAI_API_KEY ? "openai" : process.env.GEMINI_API_KEY ? "gemini" : "heuristic",
  });
}
