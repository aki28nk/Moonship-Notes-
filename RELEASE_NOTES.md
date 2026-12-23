# Moonship Notes v1.4.0

AI that works in the app, and real accounts without any setup.

## Highlights

- **AI inside the app** - AI title, summary, category, Re-sort with AI and voice transcription now call Gemini directly, so they work in the installed APK (no server needed).
- **Real accounts on your device** - create an account with your email (Gmail works) and a password. Passwords are hashed (PBKDF2), each account has its own profile and its own notes, and you can sign out and switch accounts from the menu.
- **Nothing lost** - the notes you already had are kept when you create your first account.
- Google sign-in stays available in the code for when a Supabase project is configured; the on-device accounts need zero setup.

## Install

Download `app-debug.apk` from this release (Assets below) and install it on Android. You can also update from inside the app: Settings -> Check for updates.

Note: AI uses a Gemini key embedded in the build - treat it as burnable and rotate it if it ever leaks.
