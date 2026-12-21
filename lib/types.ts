export type NoteType = "text" | "checklist" | "image" | "collection" | "voice";

export type MarkStyle = "highlight" | "bold" | "italic";

export interface Mark {
  start: number;
  end: number;
  style: MarkStyle;
}

export type BlockFont = "sans" | "serif" | "mono";
export type BlockAlign = "left" | "center" | "justify";

export interface ParagraphBlock {
  id: string;
  kind: "paragraph" | "heading" | "quote";
  text: string;
  marks?: Mark[];
  /** Inline formatting applied from the editor format bar. */
  font?: BlockFont;
  align?: BlockAlign;
  size?: 14 | 16 | 18;
}

export interface ChecklistItem {
  id: string;
  text: string;
  done: boolean;
}

export interface ChecklistBlock {
  id: string;
  kind: "checklist";
  items: ChecklistItem[];
}

export interface ImageBlock {
  id: string;
  kind: "image";
  url: string;
  alt?: string;
  caption?: string;
}

export interface StrokePoint {
  x: number;
  y: number;
}

export interface Stroke {
  id: string;
  color: string;
  width: number;
  points: StrokePoint[];
}

export interface DrawingBlock {
  id: string;
  kind: "drawing";
  strokes: Stroke[];
}

export interface DividerBlock {
  id: string;
  kind: "divider";
}

export type Block =
  | ParagraphBlock
  | ChecklistBlock
  | ImageBlock
  | DrawingBlock
  | DividerBlock;

export interface Note {
  id: string;
  owner_id: string;
  parent_collection_id: string | null;
  category_id: string | null;
  title: string;
  note_type: NoteType;
  content: Block[];
  cover_image_url: string | null;
  color_theme: string;
  emoji_badge: string | null;
  is_favorite: boolean;
  is_pinned: boolean;
  ai_summary: string | null;
  ai_confidence: number | null;
  created_at: string;
  updated_at: string;
  /** Soft delete: the note is hidden but restorable until purged. */
  deleted_at?: string | null;
}

export interface Category {
  id: string;
  user_id: string;
  name: string;
  slug: string;
  emoji: string;
  color_hex: string;
  is_ai_generated: boolean;
  created_at: string;
}

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  username: string | null;
  avatar_url: string | null;
  created_at: string;
}

export type CollaboratorRole = "viewer" | "editor";

export interface Collaborator {
  id: string;
  note_id: string;
  user_id: string;
  role: CollaboratorRole;
  invited_by: string | null;
  created_at: string;
  profile: Profile;
}

export interface Presence {
  user_id: string;
  full_name: string;
  avatar_color: string;
  block_id: string | null;
  updated_at: number;
}

export type FilterKey = "all" | "important" | "todo" | (string & {});

export type ViewMode = "grid" | "list";

export interface MenuAction {
  id: string;
  label: string;
  hint?: string;
  icon: "sort" | "layout" | "categories" | "profile";
}
