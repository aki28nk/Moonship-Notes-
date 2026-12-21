import { randomUUID } from "node:crypto";
import { slugify } from "../utils";
import type { Category, Note } from "../types";
import { categorize, type Categorization } from "./ai";
import { getDb } from "./db";
import { noteFromRow, notePlainText, type NoteRow } from "./notes";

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

const categoryFromRow = (row: CategoryRow): Category => ({
  id: row.id,
  user_id: row.user_id,
  name: row.name,
  slug: row.slug,
  emoji: row.emoji,
  color_hex: row.color_hex,
  is_ai_generated: Boolean(row.is_ai_generated),
  created_at: row.created_at,
});

export interface OrganizeResult {
  note: Note;
  category: Category;
  categorization: Categorization;
}

/**
 * Classify one note, create/reuse the category on the note owner's account,
 * and persist the category, card colour and AI summary.
 */
export async function organizeNote(row: NoteRow): Promise<OrganizeResult | null> {
  const db = getDb();
  const note = noteFromRow(row);
  const plainText = notePlainText(note);
  if (!note.title.trim() && !plainText.trim()) return null;

  const categoryRows = db
    .prepare("select * from categories where user_id = ? order by created_at")
    .all(row.owner_id) as unknown as CategoryRow[];

  const categorization = await categorize({
    title: note.title,
    plainText,
    existingCategories: categoryRows.map((category) => category.name),
    noteType: note.note_type,
    blockKinds: note.content.map((block) => block.kind),
  });

  const slug = slugify(categorization.categoryName) || "general";
  // "Important" and "To-do" are built-in dashboard filters, so AI categories
  // get distinct names instead of duplicating those pills.
  const alias: Record<string, string> = { "to-do": "Tasks", todo: "Tasks", "to-do-list": "Tasks", important: "Priority" };
  if (alias[slug]) {
    categorization.categoryName = alias[slug];
  }
  const finalSlug = slugify(categorization.categoryName) || "general";
  let categoryRow = categoryRows.find(
    (category) =>
      category.slug === finalSlug ||
      category.name.toLowerCase() === categorization.categoryName.toLowerCase(),
  );

  if (!categoryRow) {
    const id = randomUUID();
    db.prepare(
      "insert into categories (id, user_id, name, slug, emoji, color_hex, is_ai_generated, created_at) values (?, ?, ?, ?, ?, ?, 1, ?)",
    ).run(
      id,
      row.owner_id,
      categorization.categoryName.slice(0, 40),
      finalSlug,
      categorization.suggestedEmoji,
      categorization.suggestedColor,
      new Date().toISOString(),
    );
    categoryRow = db.prepare("select * from categories where id = ?").get(id) as unknown as CategoryRow;
  }

  const updatedAt = new Date().toISOString();
  db.prepare(
    `update notes set category_id = ?, color_theme = case when note_type = 'collection' then color_theme else ? end,
       ai_summary = ?, ai_confidence = ?, updated_at = ? where id = ?`,
  ).run(
    categoryRow.id,
    categorization.suggestedColor,
    categorization.shortSummary || null,
    categorization.confidence,
    updatedAt,
    row.id,
  );

  const saved = db.prepare("select * from notes where id = ?").get(row.id) as unknown as NoteRow;
  return {
    note: noteFromRow(saved),
    category: categoryFromRow(categoryRow),
    categorization,
  };
}
