# Project Specification: Full-Stack AI & Social Notes App

Build a production-ready, mobile-first (responsive to desktop/tablet) **Notes & Knowledge Management Application** with a full-stack backend, real-time social collaboration, and AI-powered automatic categorization. The UI must strictly follow the visual reference posted in the Dev squad chat (attached image): a high-contrast dark bento dashboard paired with a warm, tactile cream note editor.

---

## 1. Visual Design System & Exact UI Specifications

### A. Color Tokens & Typography
* **Dashboard (Dark Mode):**
  * Canvas Background: `#0A0A0A` (matte obsidian)
  * Elevated Surface / Menu Pill: `#161618` with `1px solid #2A2A2E`
  * Primary Text: `#FFFFFF`
  * Muted Text / Inactive Tabs: `#8E8E93`
  * Active Tab Border: `1.5px solid #FFFFFF`
  * Inactive Tab Border: `1px solid #2C2C2E`
* **Note Card Pastel Themes:**
  * **Terracotta / Coral (`checklist`):** Background `#E67550`, primary text `#1A1A1A`, completed text `#6B3828` (strikethrough), checkbox ring `#1A1A1A`
  * **Solar Yellow (`media`):** Background `#F8D856`, primary text `#1A1A1A`, timestamp `#5E5118`
  * **Warm Cream (`collection` / `editor`):** Background `#F5EED8`, primary text `#1A1A1A`, secondary text `#6E6856`
  * **Sage Green (`list`):** Background `#B8E068`, primary text `#1A1A1A`
  * **Sky Blue (`quick_image`):** Background `#9EC5E5`, primary text `#1A1A1A`
* **Editor Accents:**
  * Text Highlight Color: `#FDE047` (semi-transparent yellow marker effect behind text)
  * Floating Toolbar Surface: `rgba(218, 210, 185, 0.72)` with `backdrop-filter: blur(16px)`
  * Dark Keyboard Bar Surface: `#141414` with `#262626` keycaps
* **Typography:**
  * Font Family: `Plus Jakarta Sans` or `Inter` (loaded via Google Fonts)
  * Dashboard Header (`My Notes`): `40px`-`44px`, SemiBold (`600`), tight line-height (`1.05`), letter-spacing `-0.03em`
  * Editor Title (`Design Sprint Lecture`): `38px`, Regular/Medium (`400`-`500`), line-height `1.1`, letter-spacing `-0.02em`
  * Card Title: `18px`, SemiBold (`600`), line-height `1.2`
  * Body Text: `15px`-`16px`, Regular (`400`), line-height `1.55`
  * Radii: Note cards `28px`-`32px`, pills/buttons `9999px`, editor sheet full-bleed on mobile (`32px` rounded container on desktop preview).

### B. Screen 1: Dark Bento Dashboard (`/` or `/notes`)
* **Top Header:**
  * Left: Stacked two-line bold title `"My\nNotes"`.
  * Right: Circular `44px` dark icon button (`::` 4-dot grid icon) that opens a sleek bottom sheet/popover with: *Re-sort All with AI*, *Switch Grid/List View*, *Manage Categories*, and *User Profile / Settings*.
* **Category Filter Bar (Horizontal Scroll):**
  * Pill-shaped tabs with zero scrollbar visibility.
  * Active pill (default: `All`) has a white border and displays a small circular dark-grey count badge next to the text (e.g., `All  23`).
  * Subsequent pills: `Important`, `To-do`, plus dynamically generated AI categories (`Lectures`, `Ideas`, `Design`, etc.).
  * Tapping any pill smoothly filters the bento grid below using Framer Motion `layout` animations.
* **Bento / Masonry Grid Layout:**
  * 2-column grid with `12px`-`14px` gutters.
  * **Standard Cards (1-column wide):**
    * Top row: Title on the left, circular `32px` translucent outline button with a Heart (`lucide-react`) icon on the right to toggle favorite status.
    * **Checklist Variant (`#E67550`):** Interactive circular checkboxes directly usable from the dashboard without opening the note (updates DB optimistically). Shows strikethrough on completed items (`Buy food`).
    * **Image Note Variant (`#F8D954`):** Title + `"Updated 2h ago"` relative timestamp + cropped/cutout image anchored smoothly at the bottom edge of the card.
  * **Collection / Folder Cards (Full 2-column span):**
    * Cream pill-rounded banner (`#F5EED8`) containing a circular emoji avatar on the left (e.g., `"🤔"`), `"5 Notes"` micro-label above bold `"My Lectures"` title, and a favorite heart button on the right. Tapping opens the filtered folder view.
* **Floating Bottom Action Dock:**
  * Centered pill fixed `24px` from bottom edge with subtle drop shadow and glassmorphic blur (`backdrop-filter: blur(20px)`).
  * Left Button: Solid `#000000` circle (`56px`) with crisp white `+` icon (creates new note).
  * Right Button: Translucent dark circle (`56px`) with white Microphone icon (opens instant Voice-to-Note recording modal).

### C. Screen 2: Warm Cream Collaborative Editor (`/notes/[id]`)
* **Top Navigation Bar:**
  * Left: Circular `44px` warm-beige back button (`<`).
  * Center-Right: `"Shared to"` label + overlapping `32px` circular collaborator avatars (`-space-x-2` with `2px solid #F5EED8` ring) + circular Share/Export button (`Share` icon).
* **Title & Inline Presence:**
  * Editable borderless `textarea`/contentEditable for the large display title.
  * Real-time collaborator avatar pins rendered inside the text body where another connected user's cursor is currently focused.
* **Rich Content & Block System:**
  * Supports mixed blocks: paragraphs, bold/italic text, checklists, embedded images, and **freehand SVG drawing blocks**.
  * Empty placeholder line reads `"Tap here to continue"`.
* **Inline Floating Tool Pill:**
  * Positioned inside the editing flow (or pinned gently above the bottom bar):
    * `+` (solid black circle button): Opens block inserter (Heading, Checklist, Quote, Divider, AI Summarize).
    * `Camera` icon: Upload image from device/camera to cloud storage and embed inline.
    * `Pen / Draw` icon: Activates inline freehand drawing canvas (smooth Bezier-smoothed strokes, undo, clear, color picker) so users can sketch diagrams/notes like `"Empathize"` with arrows and hearts right inside the document.
    * `Align / List` icon: Toggles bullet/numbered list or checklist formatting.

### D. Screen 3: Selection, Highlight & Formatting Mode
* **Contextual Text Selection Overlay:**
  * When a user selects a range of text inside the editor, gently blur surrounding unfocused content (`filter: blur(6px)`, subtle cream veil) to keep focus on the highlighted passage.
  * Apply a bright yellow marker highlight (`#FDE047`) behind the selected text.
  * Render a floating pill toolbar directly above the selection with three circular translucent buttons: **Cut (`Scissors`)**, **Copy (`Copy`)**, and **Duplicate / Paste (`Clipboard`)** plus an optional **Highlight Toggle**.
* **Bottom Formatting Bar (above keyboard / pinned on desktop):**
  * Dark rounded container (`#141414`, `24px` top radius) housing:
    * `Aa` (cycles/picks font style: Sans, Serif, Mono)
    * Circular Color Swatch Picker (text/highlight color)
    * Alignment Toggle (`Left`, `Center`, `Justify`)
    * Font Size Stepper (`14`, `16`, `18` with active size highlighted in crisp white)

---

## 2. Backend Architecture & Database Schema (PostgreSQL / Supabase)

Use **Next.js (App Router)** + **Supabase** (PostgreSQL, Auth, Realtime, Storage). Include full SQL migrations and Row Level Security (RLS) policies.

```sql
-- 1. User Profiles (synced with auth.users)
create table profiles (
  id uuid references auth.users on delete cascade primary key,
  email text unique not null,
  full_name text not null,
  username text unique,
  avatar_url text,
  created_at timestamptz default now()
);

-- 2. Categories (Default + AI-Generated)
create table categories (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references profiles(id) on delete cascade not null,
  name text not null,
  slug text not null,
  emoji text default '📝',
  color_hex text default '#F5EED8',
  is_ai_generated boolean default false,
  created_at timestamptz default now(),
  unique(user_id, slug)
);

-- 3. Notes Table
create table notes (
  id uuid default gen_random_uuid() primary key,
  owner_id uuid references profiles(id) on delete cascade not null,
  parent_collection_id uuid references notes(id) on delete set null,
  category_id uuid references categories(id) on delete set null,
  title text not null default 'Untitled Note',
  note_type text check (note_type in ('text', 'checklist', 'image', 'collection', 'voice')) default 'text',
  content_json jsonb not null default '[]'::jsonb, -- Structured blocks (text, checklist items, image refs, highlight ranges)
  drawings_svg jsonb default '[]'::jsonb, -- Array of inline SVG stroke objects
  cover_image_url text,
  color_theme text default '#F5EED8',
  emoji_badge text,
  is_favorite boolean default false,
  is_pinned boolean default false,
  ai_summary text,
  ai_confidence numeric(3,2),
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- 4. Social Collaborators & Sharing Permissions
create table note_collaborators (
  id uuid default gen_random_uuid() primary key,
  note_id uuid references notes(id) on delete cascade not null,
  user_id uuid references profiles(id) on delete cascade not null,
  role text check (role in ('viewer', 'editor')) default 'editor',
  invited_by uuid references profiles(id),
  created_at timestamptz default now(),
  unique(note_id, user_id)
);

-- 5. Share Links (Public/Invite Token Access)
create table share_links (
  id uuid default gen_random_uuid() primary key,
  note_id uuid references notes(id) on delete cascade not null,
  token text unique not null,
  role text check (role in ('viewer', 'editor')) default 'viewer',
  expires_at timestamptz,
  created_at timestamptz default now()
);
```

---
*Visual reference: the attached image in the Dev squad chat (dark bento dashboard, cream editor, selection/highlight mode).*
