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
  /** #37: optional due date (YYYY-MM-DD). */
  due?: string;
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
  /** Stylus pressure 0-1 when the device reports it (#44). */
  p?: number;
}

export type BrushKind = "pen" | "marker" | "pencil" | "highlighter";

/** #49: drawing shapes and the ruler are stored as strokes with two points. */
export type ShapeKind = "line" | "rect" | "ellipse" | "arrow" | "ruler";

export interface Stroke {
  id: string;
  color: string;
  width: number;
  points: StrokePoint[];
  /** Brush tip used for this stroke (#40). */
  brush?: BrushKind;
  /** Shape / ruler stroke (#49): points are the two corners.
   *  Coordinates are in the 320x180 canvas grid, so 1 unit = 1 px of the drawn
   *  page width when the page is 320 px wide - the ruler shows the real length. */
  shape?: ShapeKind;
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

/** #47: marks where one "page" of a note ends; pages slide left/right. */
export interface PageBreakBlock {
  id: string;
  kind: "page";
}

/** #45: a reminder that fires a notification at a time. */
export interface ReminderBlock {
  id: string;
  kind: "reminder";
  text: string;
  /** ISO date-time for the reminder. */
  at: string;
  done: boolean;
}

/** #45: a countdown timer / stopwatch widget inside the note. */
export interface TimerBlock {
  id: string;
  kind: "timer";
  label: string;
  /** Countdown length in seconds. */
  duration: number;
}

export type Block =
  | ParagraphBlock
  | ChecklistBlock
  | ImageBlock
  | DrawingBlock
  | DividerBlock
  | PageBreakBlock
  | ReminderBlock
  | TimerBlock;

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
