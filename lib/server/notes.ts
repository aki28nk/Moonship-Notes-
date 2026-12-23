import type {
  Block,
  ChecklistItem,
  Collaborator,
  Mark,
  Note,
  NoteType,
  ParagraphBlock,
  Profile,
  Stroke,
} from "../types";
import { getDb } from "./db";

export interface NoteRow {
  id: string;
  owner_id: string;
  parent_collection_id: string | null;
  category_id: string | null;
  title: string;
  note_type: NoteType;
  content_json: string;
  drawings_svg: string | null;
  cover_image_url: string | null;
  color_theme: string;
  emoji_badge: string | null;
  is_favorite: number;
  is_pinned: number;
  ai_summary: string | null;
  ai_confidence: number | null;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface CollaboratorRow {
  id: string;
  note_id: string;
  user_id: string;
  role: "viewer" | "editor";
  invited_by: string | null;
  created_at: string;
}

export interface ShareLinkRow {
  id: string;
  note_id: string;
  token: string;
  role: "viewer" | "editor";
  expires_at: string | null;
  created_at: string;
}

const parseJson = <T>(value: string | null, fallback: T): T => {
  if (!value) return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
};

export const noteFromRow = (row: NoteRow): Note => ({
  id: row.id,
  owner_id: row.owner_id,
  parent_collection_id: row.parent_collection_id,
  category_id: row.category_id,
  title: row.title,
  note_type: row.note_type ?? "text",
  content: parseJson<Block[]>(row.content_json, []),
  cover_image_url: row.cover_image_url,
  color_theme: row.color_theme ?? "#F5EED8",
  emoji_badge: row.emoji_badge,
  is_favorite: Boolean(row.is_favorite),
  is_pinned: Boolean(row.is_pinned),
  ai_summary: row.ai_summary,
  ai_confidence: row.ai_confidence,
  created_at: row.created_at,
  updated_at: row.updated_at,
  deleted_at: row.deleted_at,
});

export const strokesOf = (blocks: Block[]): Stroke[] =>
  blocks.reduce<Stroke[]>(
    (all, block) => (block.kind === "drawing" ? all.concat(block.strokes) : all),
    [],
  );

export type NoteRole = "owner" | "editor" | "viewer";

export interface NoteAccess {
  note: NoteRow;
  role: NoteRole;
}

/** Mirrors the RLS rules: owner, or a collaborator with a role. */
export function noteAccess(noteId: string, userId: string): NoteAccess | null {
  const db = getDb();
  const note = db.prepare("select * from notes where id = ?").get(noteId) as unknown as
    | NoteRow
    | undefined;
  if (!note) return null;
  if (note.owner_id === userId) return { note, role: "owner" };
  const collaborator = db
    .prepare("select role from note_collaborators where note_id = ? and user_id = ?")
    .get(noteId, userId) as unknown as { role: "viewer" | "editor" } | undefined;
  if (!collaborator) return null;
  return { note, role: collaborator.role };
}

export const canEdit = (access: NoteAccess | null): boolean =>
  Boolean(access && (access.role === "owner" || access.role === "editor"));

export function listVisibleNotes(userId: string): NoteRow[] {
  return getDb()
    .prepare(
      `select distinct n.* from notes n
       left join note_collaborators c on c.note_id = n.id
       where n.deleted_at is null and (n.owner_id = ? or c.user_id = ?)
       order by n.is_pinned desc, n.updated_at desc`,
    )
    .all(userId, userId) as unknown as NoteRow[];
}

export function listCollaborators(noteId: string): Collaborator[] {
  const rows = getDb()
    .prepare("select * from note_collaborators where note_id = ? order by created_at")
    .all(noteId) as unknown as CollaboratorRow[];
  if (rows.length === 0) return [];
  const byId = new Map<string, Profile>();
  for (const row of rows) {
    const profile = getDb()
      .prepare("select id, email, full_name, username, avatar_url, created_at from profiles where id = ?")
      .get(row.user_id) as unknown as Profile | undefined;
    if (profile) byId.set(row.user_id, profile);
  }
  return rows.map((row) => ({
    id: row.id,
    note_id: row.note_id,
    user_id: row.user_id,
    role: row.role,
    invited_by: row.invited_by,
    created_at: row.created_at,
    profile:
      byId.get(row.user_id) ??
      ({
        id: row.user_id,
        email: "",
        full_name: "Unknown user",
        username: null,
        avatar_url: null,
        created_at: "",
      } satisfies Profile),
  }));
}

/** Validate + normalise a client-supplied block array before storing it. */
export function sanitiseBlocks(input: unknown): Block[] {
  if (!Array.isArray(input)) return [];
  const blocks: Block[] = [];
  let totalChars = 0;

  for (const raw of input.slice(0, 400)) {
    if (!raw || typeof raw !== "object") continue;
    const block = raw as Record<string, unknown>;
    const id = typeof block.id === "string" ? block.id.slice(0, 120) : `block-${blocks.length}`;
    const kind = block.kind;

    if (kind === "paragraph" || kind === "heading" || kind === "quote") {
      const text = typeof block.text === "string" ? block.text.slice(0, 40_000) : "";
      totalChars += text.length;
      if (totalChars > 400_000) break;
      const clean: ParagraphBlock = { id, kind, text };
      if (Array.isArray(block.marks)) {
        clean.marks = block.marks
          .slice(0, 500)
          .filter(
            (mark): mark is Mark =>
              Boolean(mark) &&
              typeof mark === "object" &&
              typeof (mark as { start?: unknown }).start === "number" &&
              typeof (mark as { end?: unknown }).end === "number" &&
              ["highlight", "bold", "italic"].includes(String((mark as { style?: unknown }).style)),
          )
          .map((mark) => ({
            start: Math.max(0, mark.start),
            end: Math.max(mark.start, mark.end),
            style: mark.style,
          }));
      }
      if (["sans", "serif", "mono"].includes(String(block.font))) {
        clean.font = block.font as "sans" | "serif" | "mono";
      }
      if (["left", "center", "justify"].includes(String(block.align))) {
        clean.align = block.align as "left" | "center" | "justify";
      }
      if ([14, 16, 18].includes(Number(block.size))) clean.size = Number(block.size) as 14 | 16 | 18;
      blocks.push(clean);
      continue;
    }

    if (kind === "checklist") {
      const items = Array.isArray(block.items) ? block.items.slice(0, 200) : [];
      blocks.push({
        id,
        kind: "checklist",
        items: items
          .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === "object")
          .map((item, index) => {
            const clean: ChecklistItem = {
              id: typeof item.id === "string" ? item.id.slice(0, 120) : `item-${index}`,
              text: typeof item.text === "string" ? item.text.slice(0, 2000) : "",
              done: Boolean(item.done),
            };
            if (typeof item.due === "string" && /^\d{4}-\d{2}-\d{2}/.test(item.due)) {
              clean.due = item.due.slice(0, 10);
            }
            return clean;
          }),
      });
      continue;
    }

    if (kind === "image") {
      const url = typeof block.url === "string" ? block.url.slice(0, 2000) : "";
      if (!/^(https?:\/\/|\/api\/media\/|data:image\/)/.test(url)) continue;
      blocks.push({
        id,
        kind: "image",
        url,
        alt: typeof block.alt === "string" ? block.alt.slice(0, 300) : undefined,
        caption: typeof block.caption === "string" ? block.caption.slice(0, 1000) : undefined,
      });
      continue;
    }

    if (kind === "drawing") {
      const strokes = Array.isArray(block.strokes) ? block.strokes.slice(0, 200) : [];
      blocks.push({
        id,
        kind: "drawing",
        strokes: strokes
          .filter((stroke): stroke is Record<string, unknown> => Boolean(stroke) && typeof stroke === "object")
          .map((stroke, index) => {
            const clean: Stroke = {
              id: typeof stroke.id === "string" ? stroke.id.slice(0, 120) : `stroke-${index}`,
              color: typeof stroke.color === "string" ? stroke.color.slice(0, 32) : "#1a1a1a",
              width: Math.min(64, Math.max(1, Number(stroke.width) || 3)),
              points: (Array.isArray(stroke.points) ? stroke.points : [])
                .slice(0, 5000)
                .filter((point): point is { x: number; y: number; p?: number } =>
                  Boolean(point) &&
                  typeof point === "object" &&
                  Number.isFinite((point as { x?: unknown }).x) &&
                  Number.isFinite((point as { y?: unknown }).y),
                )
                .map((point) => {
                  const cleanPoint: { x: number; y: number; p?: number } = {
                    x: Number(point.x),
                    y: Number(point.y),
                  };
                  const pressure = Number((point as { p?: unknown }).p);
                  if (Number.isFinite(pressure) && pressure > 0) {
                    cleanPoint.p = Math.min(1, Math.max(0.05, pressure));
                  }
                  return cleanPoint;
                }),
            };
            if (["pen", "marker", "pencil", "highlighter"].includes(String(stroke.brush))) {
              clean.brush = stroke.brush as Stroke["brush"];
            }
            if (["line", "rect", "ellipse", "arrow", "ruler"].includes(String(stroke.shape))) {
              clean.shape = stroke.shape as Stroke["shape"];
            }
            return clean;
          }),
      });
      continue;
    }

    if (kind === "divider") blocks.push({ id, kind: "divider" });
    if (kind === "page") blocks.push({ id, kind: "page" });
    if (kind === "reminder") {
      const at = typeof block.at === "string" ? block.at.slice(0, 40) : "";
      if (!/^\d{4}-\d{2}-\d{2}T/.test(at)) continue;
      blocks.push({
        id,
        kind: "reminder",
        text: typeof block.text === "string" ? block.text.slice(0, 500) : "",
        at,
        done: Boolean(block.done),
      });
    }
    if (kind === "timer") {
      blocks.push({
        id,
        kind: "timer",
        label: typeof block.label === "string" ? block.label.slice(0, 120) : "",
        duration: Math.min(24 * 3600, Math.max(5, Math.round(Number(block.duration) || 300))),
      });
    }
  }

  return blocks;
}

/** Plain text of a note, used for search and AI. */
export function notePlainText(note: Note): string {
  return note.content
    .map((block) => {
      if (block.kind === "checklist") return block.items.map((item) => item.text).join("\n");
      if (block.kind === "image") return block.caption ?? "";
      if (block.kind === "drawing" || block.kind === "divider" || block.kind === "page") return "";
      if (block.kind === "reminder") return block.text;
      if (block.kind === "timer") return block.label;
      return block.text;
    })
    .filter(Boolean)
    .join("\n");
}
