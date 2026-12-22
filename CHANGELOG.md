# Changelog

All notable changes to Moonship Notes.

## 1.2.3 - 2026-12-22
- Removed the fake "Shared to" header in the note editor: unshared notes no longer show the label or your own avatar
- The header now shows real collaborators only, and a shared note loads its collaborators as soon as you open it

## 1.2.2 - 2026-12-22
- Auto-update popup: checks GitHub Releases on launch and shows a glowing ring + spiral animation when a newer APK is available
- Update now downloads the APK with live progress (percentage and MB), then opens Android's package installer for you to confirm
- Walks through the "install unknown apps" permission when Android requires it, then resumes the install automatically
- Cancel an update download, retry after a connection error, or reopen the installer from the popup
- "Check for updates" in Settings now opens the same popup and confirms when you're already on the latest version

## 1.2.1 - 2026-12-22
- Delete dust is now much finer and denser, and the whole snap animation plays slower
- Fixed the dust curving up toward a corner: particles now flow straight down into the trash can

## 1.2.0 - 2026-12-22
- Delete animation rebuilt: the note zooms out and blurs, dissolves into dust, a trash can rises from the bottom, swallows the dust, closes its lid and goes back down - with Undo showing meanwhile
- New Delete button inside the note editor (Undo brings the note back)
- Delete buttons on note cards are always visible; collections can be deleted from home too
- Fixed: a newly created note could vanish in server mode before its first sync

## 1.1.10 - 2026-12-22
- Create-note sheet: pick a note type and a category before creating
- Editor: bold and italic marks, explicit Done button
- Matrix-style intro with the welcome hero, swipe right-to-left for the menu
- 14 note background colours and note-page-derived theming
- Android back now navigates inside the app instead of closing it
- Haptic feedback everywhere, with an on/off switch in settings
- "Mark important" now persists from the editor
- AI re-sort, summaries and voice polish (Gemini)
- In-app update check and What's new page
- Fixed a crash in native speech results (`matches`)

## 1.0.0 - 2026-12-21
- First installable Android build (Capacitor shell)
- Bento dashboard, cream editor, selection and formatting bar
- Local-first storage with Supabase schema and row level security
