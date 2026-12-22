# ISSUES audit - 22 Dec 2026

Source: `ISSUES.md` (the file has **51 numbered items**: 1-52 with #42 missing; the user calls it the 54 list).
Status is **code state**, not per-item device verification.

Legend: ✅ done in code · 🟡 partial · ⬜ not done

| # | Item | Status | Evidence / gap |
|---|---|---|---|
| 1 | Status bar gradient matched to page theme | 🟡 | `lib/native/status-bar.ts` sets a solid colour per page; no gradient |
| 2 | Ruler aligned with text | ✅ | ruled lines follow body line height (`b3f7591`) |
| 3 | Text options: size, font, italic, bold | ✅ | `format-bar.tsx` |
| 4 | Image notes: mini menu uses image cutout | 🟡 | card shows cover image, no image cutout in mini menu |
| 5 | "Important" persists | ✅ | `0bf3226`, editor toggle writes `is_favorite` |
| 6 | Save button | ✅ | explicit Done button (`6739e11`) |
| 7 | Auto-draft menu | ⬜ | no draft concept |
| 8 | Voice needs AI | ✅ | AI polish in voice modal; Gemini live-tested (device check pending) |
| 9 | Intro page designed | ✅ | `app/welcome/page.tsx` |
| 10 | First-login user flow | ✅ | auth, onboarding (name/@username/avatar), welcome |
| 11 | No server save | ✅ | API + SQLite repository, cloud sync; Supabase hosted still needs secrets |
| 12 | Social: user exists check + user creation | ✅ | People panel + `/api/usernames/check`; username created in onboarding |
| 13 | Logo: moon crater surface with "m" | 🟡 | `public/icon.svg` is an "m" + dot, no crater surface |
| 14 | Full settings: profile, theme, dark/light | 🟡 | profile/photo, haptics, updates, people; no theme / dark-light switch |
| 15 | Android back handling | ✅ | `components/native/android-back.tsx` |
| 16 | Haptic feedback on everything | 🟡 | key actions wired; not every control |
| 17 | Haptic on/off setting | ✅ | menu toggle |
| 18 | Long photo not auto-cropped | ✅ | `object-contain` in block-view |
| 19 | Image slideshow | ⬜ | - |
| 20 | Crop image in app | ⬜ | - |
| 21 | More note background colours | ✅ | 14 colours |
| 22 | Delete animation (Thanos snap) | ✅ | rebuilt in `snap-delete.tsx`: zoom+blur -> dust -> can rises -> sucks in -> lid closes -> goes down + Undo |
| 23 | Frame-by-frame animation for animatable elements | 🟡 | CSS/WAAPI/Framer motion in places; not a systematic pass |
| 24 | Smoother, optimised aesthetic pass | 🟡 | ongoing |
| 25 | Voice live transcript, equalizer in notes, AI voice on home with animation | 🟡 | live transcript + AI polish + modal; no equalizer, no home animation |
| 26 | Auto-update / update page | ✅ | update check + What's new page |
| 27 | Re-sort with AI not working | ✅ | model fixed to `gemini-3.5-flash-lite`, live-tested (device check pending) |
| 28 | Category tab: all emojis + simpler redesign | 🟡 | 10 emoji choices, no full picker |
| 29 | Prevent copying UI text | ✅ | user-select none on chrome |
| 30 | Collection folders can be themed | ⬜ | collections fixed cream |
| 31 | Remove Intro from menu | ✅ | no intro row in menu |
| 32 | Matrix intro + hello, first run only | ✅ | `app/welcome/page.tsx` + `moonship:intro-v1` |
| 33 | Profile pic from gallery + social user pic | 🟡 | profile avatar picker done; contacts show initials/text |
| 34 | Glass / frosted-glass elements | ✅ | `glass-pill` / `glass-panel` + fallback |
| 35 | Sketch on page directly + type text | ✅ | drawing block inline in editor + inline tool pill |
| 36 | Selection: blur background + box in note colour | ✅ | `[data-selecting]` CSS + `--selection-bg` |
| 37 | To-do list with more features | 🟡 | basic checklist block only |
| 38 | Use internet for references | ✅ | RESEARCH / RESEARCH-FIXES docs |
| 39 | More colours + colour wheel | 🟡 | 14 colours, no wheel |
| 40 | Brush tip collection, types, sizes | 🟡 | 5 colours x 3 widths + undo/clear; no brush tips |
| 41 | Size picker: blurred mini bar + px + 3D knob | ⬜ | - |
| 43 | Most app theming derives from note page colour | 🟡 | editor + status bar follow note colour; rest of chrome fixed |
| 44 | Pressure-sensitive sketching | ⬜ | - |
| 45 | Reminder + timer widgets inside notes | ⬜ | - |
| 46 | Export as uneditable PDF / paged images | ⬜ | share sheet only copies link |
| 47 | Slide pages per note | ⬜ | - |
| 48 | Page-change sound + animation | ⬜ | - |
| 49 | Ruler, scale and shapes with accent + settings | ⬜ | only ruled-paper toggle |
| 50 | Shared indicator only if shared | 🟡 | editor always shows "Shared to" |
| 51 | Swipe right-to-left opens menu | ✅ | dashboard touch handler |
| 52 | Notes list as AI-chat-style sliding list | ⬜ | plain list view exists, not the requested style |

## Totals

- ✅ Done in code: **24**
- 🟡 Partial: **15**
- ⬜ Not done: **12**
- **Total: 51** (the file's numbered items; #42 is missing from the file)

## Device verification

- `0` items have a per-item PASS recorded on the installed APK.
- Today's delete animation + editor delete + Undo flow was verified in the web runtime (DOM/canvas phase sampling), not yet on the APK.
