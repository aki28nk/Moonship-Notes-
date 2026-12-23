# Changelog

All notable changes to Moonship Notes.

## 1.5.0 - 2026-12-23
- Guest mode: continue without an account; notes stay on the device
- Supabase connection can be entered in the menu (URL + anon key saved on the device), so Google sign-in can be enabled without rebuilding the app; a Disconnect button removes it again

## 1.4.0 - 2026-12-23
- AI inside the APK: direct Gemini calls for title, summary, category, re-sort and voice transcription (no API server needed)
- Real on-device accounts: email + password (PBKDF2 hashed), profile, per-account notes, sign out and switch
- First account keeps the notes from before accounts existed (one-time migration)

## 1.3.1 - 2026-12-23
- Haptics on more actions: sharing, exports, drafts, categories, collections, page turns
- Animation polish (#23): staggered block entrances on page slides, pop-in palettes and size picker, lifting note cards on hover

## 1.3.0 - 2026-12-22
- Real accounts: "Continue with Google" (Gmail) and email sign-in backed by Supabase; the Android app returns from the browser through a deep link
- Pages in notes (#47, #48): insert page breaks, slide between pages, page-flip sound
- Drawing (#40, #41, #44, #49): brush tips (pen/marker/pencil/highlighter), 3D size knob with px presets, pressure-sensitive strokes, line/arrow/rectangle/ellipse/ruler tools
- Reminder + timer widgets in notes (#45) with Android local notifications
- Auto-draft snapshots with a restorable Drafts menu (#7)
- Image slideshow (#19) and in-note cropping (#20)
- Export as PDF or paged PNG images (#46), shared through Android's share sheet
- Themed collections with a colour picker (#30), colour wheel (#39), full emoji picker (#28)
- To-do upgrades (#37): progress bar, clear done, reorder, due dates
- Dark/light appearance (#14), gradient status bar (#1), new logo (#13), themed editor chrome (#43)
- AI-chat-style sliding notes list (#52), image cutouts in the compact row (#4)
- People panel shows real avatars (#33); voice equalizer and animated dock (#25)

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
