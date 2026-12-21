import { randomUUID } from "node:crypto";
import { currentUser } from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";
import { crossOrigin, fail, json, readJson } from "@/lib/server/http";
import { slugify } from "@/lib/utils";
import type { Category } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface CategoryRow {
  id: string;
  user_id: string;
  name: string;
  slug: string;
  emoji: string;
  color_hex: string;
  is_ai_generated: number;
  created_at: string;
}

const fromRow = (row: CategoryRow): Category => ({
  id: row.id,
  user_id: row.user_id,
  name: row.name,
  slug: row.slug,
  emoji: row.emoji,
  color_hex: row.color_hex,
  is_ai_generated: Boolean(row.is_ai_generated),
  created_at: row.created_at,
});

export async function GET() {
  const me = await currentUser();
  if (!me) return fail(401, "Not signed in");
  const rows = getDb()
    .prepare("select * from categories where user_id = ? order by created_at")
    .all(me.id) as unknown as CategoryRow[];
  return json({ categories: rows.map(fromRow) });
}

export async function POST(request: Request) {
  if (crossOrigin(request)) return fail(403, "Cross-origin request blocked");
  const me = await currentUser();
  if (!me) return fail(401, "Not signed in");
  const body = await readJson<{ name?: string; emoji?: string; id?: string; color?: string }>(request);
  const name = body?.name?.trim().slice(0, 40);
  if (!name) return fail(400, "Category name is required");
  const slug = slugify(name) || `category-${Date.now()}`;
  const id = typeof body?.id === "string" && /^[a-zA-Z0-9-]{8,64}$/.test(body.id) ? body.id : randomUUID();
  const color =
    typeof body?.color === "string" && /^#[0-9a-fA-F]{6}$/.test(body.color) ? body.color : "#F5EED8";

  try {
    getDb()
      .prepare(
        "insert into categories (id, user_id, name, slug, emoji, color_hex, is_ai_generated, created_at) values (?, ?, ?, ?, ?, ?, 0, ?)",
      )
      .run(
        id,
        me.id,
        name,
        slug,
        (body?.emoji ?? "📝").slice(0, 8),
        color,
        new Date().toISOString(),
      );
  } catch {
    const existing = getDb()
      .prepare("select * from categories where user_id = ? and slug = ?")
      .get(me.id, slug) as unknown as CategoryRow | undefined;
    if (existing) return json({ category: fromRow(existing) });
    return fail(400, "Could not create the category");
  }

  const row = getDb().prepare("select * from categories where id = ?").get(id) as unknown as CategoryRow;
  return json({ category: fromRow(row) }, 201);
}
