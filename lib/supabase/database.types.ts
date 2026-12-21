/**
 * Hand-written Supabase types for Moonship Notes (mirrors supabase/migrations/0001_init.sql).
 * Regenerate with `pnpm dlx supabase gen types typescript --local` once the CLI is set up.
 */

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type ProfileRow = {
  id: string;
  email: string;
  full_name: string;
  username: string | null;
  avatar_url: string | null;
  created_at: string | null;
};

export type CategoryRow = {
  id: string;
  user_id: string;
  name: string;
  slug: string;
  emoji: string | null;
  color_hex: string | null;
  is_ai_generated: boolean | null;
  created_at: string | null;
};

export type NoteRow = {
  id: string;
  owner_id: string;
  parent_collection_id: string | null;
  category_id: string | null;
  title: string;
  note_type: "text" | "checklist" | "image" | "collection" | "voice" | null;
  content_json: Json;
  drawings_svg: Json | null;
  cover_image_url: string | null;
  color_theme: string | null;
  emoji_badge: string | null;
  is_favorite: boolean | null;
  is_pinned: boolean | null;
  ai_summary: string | null;
  ai_confidence: number | null;
  created_at: string | null;
  updated_at: string | null;
};

export type NoteCollaboratorRow = {
  id: string;
  note_id: string;
  user_id: string;
  role: "viewer" | "editor" | null;
  invited_by: string | null;
  created_at: string | null;
};

export type ShareLinkRow = {
  id: string;
  note_id: string;
  token: string;
  role: "viewer" | "editor" | null;
  expires_at: string | null;
  created_at: string | null;
};

type Table<Row, Insert, Update> = {
  Row: Row;
  Insert: Insert;
  Update: Update;
  Relationships: [];
};

export interface Database {
  public: {
    Tables: {
      profiles: Table<
        ProfileRow,
        {
          id: string;
          email: string;
          full_name: string;
          username?: string | null;
          avatar_url?: string | null;
          created_at?: string | null;
        },
        {
          id?: string;
          email?: string;
          full_name?: string;
          username?: string | null;
          avatar_url?: string | null;
          created_at?: string | null;
        }
      >;
      categories: Table<
        CategoryRow,
        {
          id?: string;
          user_id: string;
          name: string;
          slug: string;
          emoji?: string | null;
          color_hex?: string | null;
          is_ai_generated?: boolean | null;
          created_at?: string | null;
        },
        {
          id?: string;
          user_id?: string;
          name?: string;
          slug?: string;
          emoji?: string | null;
          color_hex?: string | null;
          is_ai_generated?: boolean | null;
          created_at?: string | null;
        }
      >;
      notes: Table<
        NoteRow,
        {
          id?: string;
          owner_id: string;
          parent_collection_id?: string | null;
          category_id?: string | null;
          title?: string;
          note_type?: NoteRow["note_type"];
          content_json?: Json;
          drawings_svg?: Json | null;
          cover_image_url?: string | null;
          color_theme?: string | null;
          emoji_badge?: string | null;
          is_favorite?: boolean | null;
          is_pinned?: boolean | null;
          ai_summary?: string | null;
          ai_confidence?: number | null;
          created_at?: string | null;
          updated_at?: string | null;
        },
        {
          id?: string;
          owner_id?: string;
          parent_collection_id?: string | null;
          category_id?: string | null;
          title?: string;
          note_type?: NoteRow["note_type"];
          content_json?: Json;
          drawings_svg?: Json | null;
          cover_image_url?: string | null;
          color_theme?: string | null;
          emoji_badge?: string | null;
          is_favorite?: boolean | null;
          is_pinned?: boolean | null;
          ai_summary?: string | null;
          ai_confidence?: number | null;
          created_at?: string | null;
          updated_at?: string | null;
        }
      >;
      note_collaborators: Table<
        NoteCollaboratorRow,
        {
          id?: string;
          note_id: string;
          user_id: string;
          role?: "viewer" | "editor" | null;
          invited_by?: string | null;
          created_at?: string | null;
        },
        {
          id?: string;
          note_id?: string;
          user_id?: string;
          role?: "viewer" | "editor" | null;
          invited_by?: string | null;
          created_at?: string | null;
        }
      >;
      share_links: Table<
        ShareLinkRow,
        {
          id?: string;
          note_id: string;
          token: string;
          role?: "viewer" | "editor" | null;
          expires_at?: string | null;
          created_at?: string | null;
        },
        {
          id?: string;
          note_id?: string;
          token?: string;
          role?: "viewer" | "editor" | null;
          expires_at?: string | null;
          created_at?: string | null;
        }
      >;
    };
    Views: Record<never, never>;
    Functions: {
      resolve_share_link: {
        Args: { share_token: string };
        Returns: { note_id: string; role: string; expires_at: string | null }[];
      };
      get_shared_note: {
        Args: { share_token: string };
        Returns: NoteRow[];
      };
      owns_note: { Args: { target_note_id: string }; Returns: boolean };
      has_note_access: { Args: { target_note_id: string }; Returns: boolean };
      can_edit_note: { Args: { target_note_id: string }; Returns: boolean };
      note_id_from_path: { Args: { object_name: string }; Returns: string | null };
    };
    Enums: Record<never, never>;
    CompositeTypes: Record<never, never>;
  };
}
