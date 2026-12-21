import { randomUUID } from "node:crypto";
import { currentUser } from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";
import { crossOrigin, fail, json, readJson } from "@/lib/server/http";
import {
  listVisibleNotes,
  noteAccess,
  noteFromRow,
  type NoteRow,
} from "@/lib/server/notes";
import type { NoteType } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NOTE_TYPES: NoteType[] = ["text", "checklist", "image", "collection", "voice"];
const COLORS = ["#E67550", "#F8D856", "#F5EED8", "#B8E068", "#9EC5E5"];
const now = () => new Date().toISOString();

export async function GET(request: Request) {
  const me = await currentUser();
  if (!me) return fail(401, "Not signed in");

  const params = new URL(request.url).searchParams;
  const category = params.get("category");
  const favorite = params.get("favorite");
  const search = params.get("search")?.trim().toLowerCase();

  let rows = listVisibleNotes(me.id);
  if (category) {
    const categoryRow = getDb()
      .prepare("select id from categories where id = ? or slug = ?")
      .get(category, category) as unknown as { id: string } | undefined;
    rows = rows.filter((row) => row.category_id === categoryRow?.id);
  }
  if (favorite === "true") rows = rows.filter((row) => Boolean(row.is_favorite));
  if (search) {
    rows = rows.filter((row) =>
      `${row.title} ${row.content_json}`.toLowerCase().includes(search),
    );
  }

  const notes = rows.map(noteFromRow);
  const all = listVisibleNotes(me.id).map(noteFromRow);
  const counts: Record<string, number> = {
    all: all.length,
    important: all.filter((note) => note.is_favorite).length,
    todo: all.filter(
      (note) => note.note_type === "checklist" || note.content.some((block) => block.kind === "checklist"),
    ).length,
  };
  for (const row of getDb().prepare("select id from categories where user_id = ?").all(me.id) as unknown as Array<{ id: string }>) {
    counts[row.id] = all.filter((note) => note.category_id === row.id).length;
  }

  return json({ notes, counts });
}

interface CreateBody {
  id?: string;
  title?: string;
  noteType?: NoteType;
  colorTheme?: string;
  categoryId?: string | null;
  parentCollectionId?: string | null;
  emojiBadge?: string | null;
}

export async function POST(request: Request) {
  if (crossOrigin(request)) return fail(403, "Cross-origin request blocked");
  const me = await currentUser();
  if (!me) return fail(401, "Not signed in");
  const body = (await readJson<CreateBody>(request)) ?? {};

  if (body.parentCollectionId) {
    const access = noteAccess(body.parentCollectionId, me.id);
    if (!access) return fail(404, "Parent collection not found");
  }
  if (body.categoryId) {
    const owned = getDb()
      .prepare("select id from categories where id = ? and user_id = ?")
      .get(body.categoryId, me.id);
    if (!owned) return fail(400, "Unknown category");
  }

  const id = typeof body.id === "string" && /^[a-zA-Z0-9-]{8,64}$/.test(body.id) ? body.id : randomUUID();
  const timestamp = now();
  const content = [{ id: `block-${randomUUID().slice(0, 8)}`, kind: "paragraph", text: "" }];
  const noteType: NoteType =
    body.noteType && NOTE_TYPES.includes(body.noteType) ? body.noteType : "text";
  const colorTheme =
    typeof body.colorTheme === "string" && COLORS.includes(body.colorTheme) ? body.colorTheme : "#F5EED8";

  try {
    getDb()
      .prepare(
        `insert into notes (id, owner_id, parent_collection_id, category_id, title, note_type,
           content_json, drawings_svg, color_theme, emoji_badge, created_at, updated_at)
         values (?, ?, ?, ?, ?, ?, ?, '[]', ?, ?, ?, ?)`,
      )
      .run(
        id,
        me.id,
        body.parentCollectionId ?? null,
        body.categoryId ?? null,
        (body.title ?? "Untitled Note").slice(0, 300),
        noteType,
        JSON.stringify(content),
        colorTheme,
        body.emojiBadge ?? null,
        timestamp,
        timestamp,
      );
  } catch {
    const existing = noteAccess(id, me.id);
    if (existing) return json({ note: noteFromRow(existing.note) }, 200);
    return fail(400, "Could not create the note");
  }

  const row = getDb().prepare("select * from notes where id = ?").get(id) as unknown as NoteRow;
  return json({ note: noteFromRow(row) }, 201);
}
