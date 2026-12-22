# Moonship Notes v1.2.0

Delete, rebuilt the way the user described - plus delete inside the editor.

## Highlights

- **Thanos-snap delete** - on the home screen the note zooms out a little and blurs, dissolves into dust-like particles, a trash can pops up from the bottom, sucks every particle in, the lid closes and the can goes back down. The Undo snackbar shows the whole time.
- **Delete inside the editor** - a Delete button right in the note, with Undo on the way back home.
- **Always-visible delete** - the trash button on note cards is no longer hover-only; collections can be deleted from the home screen as well.
- **Fix** - a freshly created note could vanish in server mode before its first sync finished (404 race with the live-sync poll).

## Tech

Next.js (App Router) · TypeScript · Tailwind CSS · Framer Motion · Canvas dust simulation · Capacitor Android shell.

## Install

Download `app-debug.apk` from this release (Assets below) and install it on Android.
