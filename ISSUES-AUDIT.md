# ISSUES audit - 23 Dec 2026 (after v1.3.0)

Source: `ISSUES.md` (the file has **51 numbered items**: 1-52 with #42 missing; the user calls it the 54 list).
Status is **code state**, not per-item device verification.

Legend: ✅ done in code · 🟡 partial · ⬜ not done

| # | Item | Status | Evidence / gap |
|---|---|---|---|
| 1 | Status bar gradient matched to page theme | ✅ | Overlay status bar + `#status-gradient` layer using `--status-top`; every page sets its colour |
| 2 | Ruler aligned with text | ✅ | ruled lines follow body line height (`b3f7591`) |
| 3 | Text options: size, font, italic, bold | ✅ | `format-bar.tsx` |
| 4 | Image notes: mini menu uses image cutout | ✅ | compact list row shows the note's image |
| 5 | "Important" persists | ✅ | `0bf3226`, editor toggle writes `is_favorite` |
| 6 | Save button | ✅ | explicit Done button (`6739e11`) |
| 7 | Auto-draft menu | ✅ | `lib/drafts.ts` + `drafts-sheet.tsx`: rolling snapshots, restore/delete |
| 8 | Voice needs AI | ✅ | AI polish in voice modal |
| 9 | Intro page designed | ✅ | `app/welcome/page.tsx` |
| 10 | First-login user flow | ✅ | auth, onboarding, welcome |
| 11 | No server save | ✅ | API + SQLite repository, cloud sync; Supabase path now wired into the store |
| 12 | Social: user exists check + user creation | ✅ | People panel + `/api/usernames/check` + Supabase profile lookup |
| 13 | Logo: moon crater surface with "m" | ✅ | new `public/icon.svg`, Android vector + all mipmap PNGs |
| 14 | Full settings: profile, theme, dark/light | ✅ | Appearance switch (dark/light) in the menu, persisted |
| 15 | Android back handling | ✅ | `components/native/android-back.tsx` |
| 16 | Haptic feedback on everything | 🟡 | menu rows, filter tabs, dock, page flips, share/export, drafts, categories, collections, editor actions; a handful of minor controls remain |
| 17 | Haptic on/off setting | ✅ | menu toggle |
| 18 | Long photo not auto-cropped | ✅ | `object-contain` in block-view |
| 19 | Image slideshow | ✅ | `image-tools.tsx` slideshow (arrows, dots, autoplay) |
| 20 | Crop image in app | ✅ | crop dialog with handles, canvas crop |
| 21 | More note background colours | ✅ | 14 colours + colour wheel |
| 22 | Delete animation (Thanos snap) | ✅ | `snap-delete.tsx` |
| 23 | Frame-by-frame animation for animatable elements | ✅ | page slides + staggered block entrances, chat list, equalizer, pop-in palettes/size picker, card lifts, snap delete, sheet springs (v1.3.1) |
| 24 | Smoother, optimised aesthetic pass | 🟡 | ongoing |
| 25 | Voice live transcript, equalizer, home AI voice animation | ✅ | live mic-level equalizer + animated dock |
| 26 | Auto-update / update page | ✅ | in-app updater (v1.2.2) + What's new |
| 27 | Re-sort with AI not working | ✅ | model fixed, live-tested |
| 28 | Category tab: all emojis + simpler redesign | ✅ | grouped emoji picker + free-text any emoji |
| 29 | Prevent copying UI text | ✅ | user-select none on chrome |
| 30 | Collection folders can be themed | ✅ | collection card/page follow `color_theme` + palette |
| 31 | Remove Intro from menu | ✅ | no intro row in menu |
| 32 | Matrix intro + hello, first run only | ✅ | `app/welcome/page.tsx` |
| 33 | Profile pic from gallery + social user pic | ✅ | People list/lookup show real avatars when the profile has one |
| 34 | Glass / frosted-glass elements | ✅ | `glass-pill` / `glass-panel` + fallback |
| 35 | Sketch on page directly + type text | ✅ | drawing block inline + tool pill |
| 36 | Selection: blur background + box in note colour | ✅ | `[data-selecting]` CSS + `--selection-bg` |
| 37 | To-do list with more features | ✅ | progress, clear done, reorder, due dates |
| 38 | Use internet for references | ✅ | RESEARCH / RESEARCH-FIXES docs |
| 39 | More colours + colour wheel | ✅ | `components/ui/color-wheel.tsx` in editor and collections |
| 40 | Brush tip collection, types, sizes | ✅ | pen/marker/pencil/highlighter + size knob |
| 41 | Size picker: blurred mini bar + px + 3D knob | ✅ | blurred bar, px readout, 3D knob, presets, themed |
| 43 | Most app theming derives from note page colour | ✅ | editor chrome (`glass-pill`, panels, toolbars) from `--page-theme` |
| 44 | Pressure-sensitive sketching | ✅ | stylus pressure per point, per-segment width |
| 45 | Reminder + timer widgets inside notes | ✅ | reminder (local notifications) + countdown timer blocks |
| 46 | Export as uneditable PDF / paged images | ✅ | hand-written PDF + paged PNG zip, native share sheet |
| 47 | Slide pages per note | ✅ | page-break blocks, only when the note has them |
| 48 | Page-change sound + animation | ✅ | WebAudio page-flip + slide in/out |
| 49 | Ruler, scale and shapes with accent + settings | ✅ | line/arrow/rect/ellipse/ruler with colour + width |
| 50 | Shared indicator only if shared | ✅ | header shows "Shared to" only with real collaborators (v1.2.3) |
| 51 | Swipe right-to-left opens menu | ✅ | dashboard touch handler |
| 52 | Notes list as AI-chat-style sliding list | ✅ | chat-bubble rows sliding in from the left |

## Accounts

- **On-device accounts (v1.4.0, works everywhere):** email + password with PBKDF2 hashing, profile, per-account notes, sign out / switch. No external service needed.
- **Google sign-in (code ready):** needs the Supabase project keys in the build (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`) and the Google provider enabled in Supabase with `com.moonship.notes://login-callback` as an allowed redirect URL. Google requires a one-time OAuth client in the user's Google account, which cannot be created from the app.
- **AI in the APK:** direct Gemini calls with a build-time key (`GEMINI_API_KEY` in CI). The key is extractable from the APK - rotate it if it leaks.
