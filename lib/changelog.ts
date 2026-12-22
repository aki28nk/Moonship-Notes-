/** In-app changelog. Keep in sync with CHANGELOG.md at the repo root. */
export interface ChangelogEntry {
  version: string;
  date: string;
  items: string[];
}

export const changelog: ChangelogEntry[] = [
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
