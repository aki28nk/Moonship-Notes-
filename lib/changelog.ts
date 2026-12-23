/** In-app changelog. Keep in sync with CHANGELOG.md at the repo root. */
export interface ChangelogEntry {
  version: string;
  date: string;
  items: string[];
}

export const changelog: ChangelogEntry[] = [
  {
    version: "1.5.0",
    date: "2026-12-23",
    items: [
      "Guest mode: use the app without an account - notes stay on this device",
      "Google sign-in is no longer a dead end: connect your Supabase project right in the menu, no rebuild needed",
    ],
  },
  {
    version: "1.4.0",
    date: "2026-12-23",
    items: [
      "AI now works inside the app: titles, summaries, categories and voice transcription call Gemini directly",
      "Real accounts on the device: sign up with your email (Gmail works), a hashed password and your own profile - separate notes per account",
      "Sign out from the menu and switch accounts; older notes are kept when you create your first account",
    ],
  },
  {
    version: "1.3.1",
    date: "2026-12-23",
    items: [
      "Haptic feedback on more actions: sharing, exports, drafts, categories, collections, page turns",
      "Animation polish: staggered block entrances when pages slide, popping palettes, lifting note cards",
    ],
  },
  {
    version: "1.3.0",
    date: "2026-12-22",
    items: [
      "Real accounts: sign in with Google (Gmail) or email when the Supabase project is configured",
      "Pages in notes: add page breaks and slide between pages with a page-flip sound",
      "Drawing upgrades: brush tips, a 3D brush-size knob, pressure-sensitive strokes, shapes and a measuring ruler",
      "Insert reminders (with Android notifications) and countdown timers right inside a note",
      "Auto-drafts: snapshots while you write, restorable from the Drafts menu",
      "Image tools: slideshow over every image, and crop an image in the note",
      "Export a note as an uneditable PDF or as paged PNG images",
      "Themed collections, a colour wheel, a full emoji picker, to-do due dates and item reordering",
      "Dark and light appearance, a gradient status bar and a new moon-crater logo",
      "The notes list is now an AI-chat-style sliding thread",
    ],
  },
  {
    version: "1.2.3",
    date: "2026-12-22",
    items: [
      "Removed the fake \"Shared to\" header in the note editor: unshared notes no longer show the label or your own avatar",
      "The header now shows real collaborators only, and a shared note loads its collaborators as soon as you open it",
    ],
  },
  {
    version: "1.2.2",
    date: "2026-12-22",
    items: [
      "Auto-update popup: checks GitHub Releases on launch and shows a glowing ring + spiral animation when a newer APK is available",
      "Update now downloads the APK with live progress (percentage and MB), then opens Android's package installer for you to confirm",
      "Walks through the \"install unknown apps\" permission when Android requires it, then resumes the install automatically",
      "Cancel an update download, retry after a connection error, or reopen the installer from the popup",
      "\"Check for updates\" in Settings now opens the same popup and confirms when you're already on the latest version",
    ],
  },
  {
    version: "1.2.1",
    date: "2026-12-22",
    items: [
      "Delete dust is now much finer and denser, and the whole snap animation plays slower",
      "Fixed the dust curving up toward a corner: particles now flow straight down into the trash can",
    ],
  },
  {
    version: "1.2.0",
    date: "2026-12-22",
    items: [
      "Delete animation rebuilt: the note zooms out and blurs, dissolves into dust, a trash can rises from the bottom, swallows the dust, closes its lid and goes back down - with Undo showing meanwhile",
      "New Delete button inside the note editor (Undo brings the note back)",
      "Delete buttons on note cards are always visible; collections can be deleted from home too",
      "Fixed: a newly created note could vanish in server mode before its first sync",
    ],
  },
  {
    version: "1.1.10",
    date: "2026-12-22",
    items: [
      "Create-note sheet: pick a note type and a category before creating",
      "Editor: bold and italic marks, explicit Done button",
      "Matrix-style intro with the welcome hero, swipe right-to-left for the menu",
      "14 note background colours and note-page-derived theming",
      "Android back now navigates inside the app instead of closing it",
      "Haptic feedback everywhere, with an on/off switch in settings",
      "\"Mark important\" now persists from the editor",
      "AI re-sort, summaries and voice polish (Gemini)",
      "In-app update check and What's new page",
      "Fixed a crash in native speech results (matches)",
    ],
  },
  {
    version: "1.0.0",
    date: "2026-12-21",
    items: [
      "First installable Android build (Capacitor shell)",
      "Bento dashboard, cream editor, selection and formatting bar",
      "Local-first storage with Supabase schema and row level security",
    ],
  },
];
