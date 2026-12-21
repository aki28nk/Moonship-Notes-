import { unlinkSync } from "node:fs";
import path from "node:path";
import { currentUser } from "@/lib/server/auth";
import { getDb, UPLOAD_DIR } from "@/lib/server/db";
import { crossOrigin, fail, json, readJson } from "@/lib/server/http";
import {
  canEdit,
  noteAccess,
  noteFromRow,
  sanitiseBlocks,
  strokesOf,
  type NoteRow,
} from "@/lib/server/notes";
import type { Note } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const now = () => new Date().toISOString();

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  const me = await currentUser();
  if (!me) return fail(401, "Not signed in");
  const { id } = await context.params;
  const access = noteAccess(id, me.id);
  if (!access) return fail(404, "Note not found");
  return json({ note: noteFromRow(access.note), role: access.role });
}

function wouldCycle(noteId: string, parentId: string): boolean {
  let cursor: string | null = parentId;
  for (let depth = 0; cursor && depth < 64; depth += 1) {
    if (cursor === noteId) return true;
    const row = getDb()
      .prepare("select parent_collection_id from notes where id = ?")
      .get(cursor) as unknown as { parent_collection_id: string | null } | undefined;
    cursor = row?.parent_collection_id ?? null;
  }
  return false;
}

const mediaUrlsIn = (note: Note): string[] => {
  const urls: string[] = [];
  if (note.cover_image_url) urls.push(note.cover_image_url);
  for (const block of note.content) {
    if (block.kind === "image") urls.push(block.url);
  }
  return urls.filter((url) => url.startsWith("/api/media/"));
};

export async function PATCH(request: Request, context: RouteContext) {
  if (crossOrigin(request)) return fail(403, "Cross-origin request blocked");
  const me = await currentUser();
  if (!me) return fail(401, "Not signed in");
  const { id } = await context.params;
  const access = noteAccess(id, me.id);
  if (!access) return fail(404, "Note not found");
  if (!canEdit(access)) return fail(403, "You have view-only access to this note");

  const body = await readJson<Partial<Note>>(request);
  if (!body) return fail(400, "Invalid request body");

  const expected = new URL(request.url).searchParams.get("expectedUpdatedAt");
  const assignments: string[] = [];
  const values: Array<string | number | null> = [];

  const set = (column: string, value: string | number | null) => {
    assignments.push(`${column} = ?`);
    values.push(value);
  };

  if (typeof body.title === "string") set("title", body.title.slice(0, 300));
  if (typeof body.note_type === "string" && ["text", "checklist", "image", "collection", "voice"].includes(body.note_type)) {
    set("note_type", body.note_type);
  }
  if (body.content !== undefined) {
    const blocks = sanitiseBlocks(body.content);
    set("content_json", JSON.stringify(blocks));
    set("drawings_svg", JSON.stringify(strokesOf(blocks)));
  }
  if (body.category_id !== undefined) {
    if (body.category_id !== null) {
      const category = getDb()
        .prepare("select id from categories where id = ? and user_id in (?, ?)")
        .get(body.category_id, me.id, access.note.owner_id);
      if (!category) return fail(400, "Unknown category");
    }
    set("category_id", body.category_id);
  }
  if (body.parent_collection_id !== undefined) {
    if (body.parent_collection_id !== null) {
      if (body.parent_collection_id === id || wouldCycle(id, body.parent_collection_id)) {
        return fail(400, "A collection cannot contain itself");
      }
      if (!noteAccess(body.parent_collection_id, me.id)) return fail(404, "Parent collection not found");
    }
    set("parent_collection_id", body.parent_collection_id);
  }
  if (body.cover_image_url !== undefined) {
    const url = body.cover_image_url;
    if (url !== null && !/^(https?:\/\/|\/api\/media\/|data:image\/)/.test(url)) {
      return fail(400, "Invalid cover image URL");
    }
    set("cover_image_url", url);
  }
  if (typeof body.color_theme === "string" && /^#[0-9a-fA-F]{6}$/.test(body.color_theme)) {
    set("color_theme", body.color_theme);
  }
  if (body.emoji_badge !== undefined) set("emoji_badge", body.emoji_badge);
  if (typeof body.is_favorite === "boolean") set("is_favorite", body.is_favorite ? 1 : 0);
  if (typeof body.is_pinned === "boolean") set("is_pinned", body.is_pinned ? 1 : 0);
  if (body.ai_summary !== undefined) set("ai_summary", body.ai_summary);
  if (body.ai_confidence !== undefined) set("ai_confidence", body.ai_confidence);
  if (body.deleted_at !== undefined) {
    set("deleted_at", body.deleted_at);
    // Children follow their collection into the bin and back out of it.
    if (body.deleted_at) {
      getDb()
        .prepare("update notes set deleted_at = ? where parent_collection_id = ? and deleted_at is null")
        .run(body.deleted_at, id);
    }
  }

  if (assignments.length === 0) {
    return json({ note: noteFromRow(access.note) });
  }

  set("updated_at", now());
  values.push(id);
  let where = "id = ?";
  if (expected) {
    where += " and updated_at = ?";
    values.push(expected);
  }

  const result = getDb()
    .prepare(`update notes set ${assignments.join(", ")} where ${where}`)
    .run(...values);

  if (Number(result.changes) === 0) {
    return fail(409, "This note changed somewhere else. Reload before saving.");
  }

  const row = getDb().prepare("select * from notes where id = ?").get(id) as unknown as NoteRow;
  return json({ note: noteFromRow(row) });
}

export async function DELETE(request: Request, context: RouteContext) {
  if (crossOrigin(request)) return fail(403, "Cross-origin request blocked");
  const me = await currentUser();
  if (!me) return fail(401, "Not signed in");
  const { id } = await context.params;
  const access = noteAccess(id, me.id);
  if (!access) return fail(404, "Note not found");
  if (access.role !== "owner") return fail(403, "Only the owner can delete this note");

  const note = noteFromRow(access.note);
  getDb().prepare("delete from notes where id = ?").run(id);

  // Best-effort cleanup of the note's uploaded media.
  for (const url of mediaUrlsIn(note)) {
    const name = path.basename(url);
    try {
      unlinkSync(path.join(UPLOAD_DIR, name));
    } catch {
      /* already gone */
    }
  }

  return json({ ok: true });
}
