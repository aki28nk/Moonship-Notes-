# Moonship Notes - user issue list (52 items)

Owners: **[M]** Max (UI/editor/motion) · **[U]** Ultron (native/platform/data/social/AI) · **[L]** Librarian (research/design) · **[E]** Edith (QA).
Everything targets `notes-app` (the APK source). No demo data; features stay.

## A. Shell, status bar & navigation
1. Status bar: gradient under the status bar, matched to the page theme. [U+M]
9. Intro page is too plain - make it feel designed. [M]
11. No server save. [U]
14. Full settings menu: profile, theme, dark/light. [M]
15. Back button exits the app - handle Android back properly. [U]
31. Why is Intro in the menu? Remove it. [M]
32. Intro: matrix-style falling code + Apple-style "hello" welcome, first run only. [M]
51. Open the menu by swiping right to left. [M]
52. Notes list as an AI-chat-style list, sliding left to right. [M]

## B. Editor, text & drawing
2. Text mode with ruler is off against the text. [M]
3. Missing text options: size, font, italic, bold. [M]
18. Long photo auto-crops - show the full photo. [M]
19. Image slideshow option. [M]
20. Crop image inside the app. [M]
35. Sketch on the page directly and type text - no separate mini tab box. [M]
36. On selection: blur the background and box the selected text in the note-page colour. [M]
37. To-do list with more features. [M]
40. Brush tip collection, types and sizes. [M]
41. Size picker: tap the size icon -> mini blurred smooth horizontal bar with px + 3D scrolling knob, themed to the note page. [M]
43. Most app theming derives from the note page colour. [M]
44. Pressure-sensitive sketching. [M]
45. Reminder + timer widgets inside notes. [M+U]
47. Slide pages per note, only when enabled for that note. [M]
48. Page-change sound + animation when slide pages exist. [M]
49. Ruler, scale and shapes with colour accent + their own settings. [M]

## C. Note cards, types & data
4. Image notes: mini menu should show image cutout instead of plain. [M]
5. "Important" can't actually save a note as important. [U]
6. No save button. [M]
7. No auto-draft menu. [M+U]
10. No first-login user flow. [M+U]
21. More background colours for notes. [M]
28. Category tab: all emojis + simpler redesign. [M]
30. Collection folders can be themed. [M]
39. More colours + a colour wheel. [M]
50. Shared indicator: show only if shared. [M]

## D. Social
12. Social page broken: adding a user should show if they exist; needs a user-creation menu first. [U]
33. Social user pic + profile pic from gallery. [U+M]

## E. Voice & AI
8. Voice needs AI - and Edith's check overstated it. [U]
25. Voice: live transcript; voice rec with equalizer inside notes; AI voice features on home with animation. [U+M]
27. Re-sort with AI not working. [U]
26. Auto-update feature / update page in settings. [U]

## F. Platform / native
13. Logo is bad - design a simple but unique mark: moon crater surface with an "m". [M+L]
16. Haptic feedback on everything. [U]
17. Haptic on/off setting. [U]
29. Prevent copying UI text. [M]
34. Missing glass / frosted-glass elements. [M]
38. Use the internet for references, ideas and data (user allowed). [L]
22. Delete animation: Thanos-snap dust + mini trash bin appears then goes. [M]
23. Frame-by-frame animation for animatable elements. [M]
24. Smoother, optimised, multi-functional aesthetic pass. [all]
46. Export notes as uneditable PDF or paged images. [U+M]

## Needs from the user
- AI provider key (for real voice transcription/summaries) - Supabase secrets.
  - v1.4.0: AI now also runs directly in the APK with a Gemini key from the CI secret `GEMINI_API_KEY`.
- Google sign-in: one-time OAuth setup in the user's Google account + Supabase keys (see ISSUES-AUDIT.md). On-device accounts work without it.
