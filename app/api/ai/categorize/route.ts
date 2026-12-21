import { currentUser } from "@/lib/server/auth";
import { crossOrigin, fail, json, readJson } from "@/lib/server/http";
import { noteAccess } from "@/lib/server/notes";
import { organizeNote } from "@/lib/server/organize";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface Body {
  noteId?: string;
  title?: string;
  plainText?: string;
  existingCategories?: string[];
}

export async function POST(request: Request) {
  if (crossOrigin(request)) return fail(403, "Cross-origin request blocked");
  const me = await currentUser();
  if (!me) return fail(401, "Not signed in");
  const body = await readJson<Body>(request);
  if (!body?.noteId) return fail(400, "noteId is required");

  const access = noteAccess(body.noteId, me.id);
  if (!access) return fail(404, "Note not found");
  if (access.role === "viewer") return fail(403, "You have view-only access to this note");

  const result = await organizeNote(access.note);
  if (!result) return fail(400, "Write something before asking AI to categorise the note");
  return json(result);
}
