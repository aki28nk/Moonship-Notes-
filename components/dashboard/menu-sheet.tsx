"use client";

import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  Camera,
  ChevronRight,
  History,
  LayoutList,
  LogOut,
  RefreshCw,
  RotateCcw,
  Moon,
  Sparkles,
  Sun,
  Tags,
  Trash2,
  UserRound,
  Users,
  Vibrate,
  X,
  type LucideIcon,
} from "lucide-react";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { addContact, loadContacts, removeContact, type Contact } from "@/lib/contacts";
import { findProfileByUsername, signInWithGoogle } from "@/lib/supabase/auth";
import {
  isSupabaseConfigured,
  setSupabaseRuntimeConfig,
  supabaseConfigSource,
  supabaseRuntimeConfig,
} from "@/lib/supabase/client";
import { changelog } from "@/lib/changelog";
import { requestUpdateCheck } from "@/lib/native/app-update";
import { applyTheme, getTheme, type AppTheme } from "@/lib/theme";
import { hapticsEnabled, setHapticsEnabled, tapHaptic } from "@/lib/native/haptics";
import { loadLocalAvatar, readImageAsDataUrl, saveLocalAvatar } from "@/lib/profile-avatar";
import { useNotes } from "@/lib/store";
import type { Profile, ViewMode } from "@/lib/types";
import { initials, relativeTime } from "@/lib/utils";

interface MenuSheetProps {
  open: boolean;
  onClose: () => void;
  viewMode: ViewMode;
  profile: Profile;
  noteCount: number;
  categoryCount: number;
  syncMode: "local" | "cloud";
  onSortWithAI: () => void;
  onToggleView: () => void;
  onManageCategories: () => void;
  /** Ends the session (server, Supabase or the on-device account). */
  onSignOut?: () => Promise<void>;
  /** Persists the profile (cloud) - absent in local-only mode. */
  onSaveProfile?: (input: {
    full_name: string;
    username: string;
    avatar_url: string | null;
  }) => Promise<void>;
}

interface MenuRowProps {
  icon: LucideIcon;
  label: string;
  hint?: string;
  onClick: () => void;
}

function MenuRow({ icon: Icon, label, hint, onClick }: MenuRowProps) {
  return (
    <button
      type="button"
      onClickCapture={() => void tapHaptic()}
      onClick={onClick}
      className="flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-left transition hover:bg-white/5 active:scale-[0.99]"
    >
      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-white/10 text-chalk">
        <Icon size={18} />
      </span>
      <span className="flex-1">
        <span className="block text-[15px] font-medium text-chalk">{label}</span>
        {hint ? <span className="block text-xs text-muted">{hint}</span> : null}
      </span>
      <ChevronRight size={16} className="text-muted" />
    </button>
  );
}

export function MenuSheet({
  open,
  onClose,
  viewMode,
  profile,
  noteCount,
  categoryCount,
  syncMode,
  onSortWithAI,
  onToggleView,
  onManageCategories,
  onSaveProfile,
  onSignOut,
}: MenuSheetProps) {
  const [showProfile, setShowProfile] = useState(false);
  const [showPeople, setShowPeople] = useState(false);
  const [showUpdates, setShowUpdates] = useState(false);
  const [showTrash, setShowTrash] = useState(false);
  const { deletedNotes, restoreNote, purgeNote } = useNotes();
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [usernameQuery, setUsernameQuery] = useState("");
  const [checking, setChecking] = useState(false);
  const [lookup, setLookup] = useState<{
    found: boolean;
    message: string;
    profile?: { username: string; full_name: string; avatar_url: string | null };
  } | null>(null);
  const [hapticsOn, setHapticsOn] = useState(true);
  const [theme, setTheme] = useState<AppTheme>("dark");
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [supabaseUrlInput, setSupabaseUrlInput] = useState("");
  const [supabaseKeyInput, setSupabaseKeyInput] = useState("");
  const [supabaseConnected, setSupabaseConnected] = useState(false);
  const [supabaseSource, setSupabaseSource] = useState<"build" | "device" | "none">("none");
  const [localAvatar, setLocalAvatar] = useState<string | null>(null);
  const avatarInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) {
      setShowProfile(false);
      setShowPeople(false);
      setShowUpdates(false);
      setShowTrash(false);
      return;
    }
    setHapticsOn(hapticsEnabled());
    setTheme(getTheme());
    setSupabaseConnected(isSupabaseConfigured());
    setSupabaseSource(supabaseConfigSource());
    const runtime = supabaseRuntimeConfig();
    setSupabaseUrlInput(runtime.url);
    setSupabaseKeyInput(runtime.anonKey);
    setContacts(loadContacts());
    setLocalAvatar(loadLocalAvatar());
  }, [open]);

  /* Profile photo (#33): upload in cloud mode, keep it on the device otherwise. */
  const avatarSrc = profile.avatar_url ?? localAvatar;

  const pickAvatar = async (file: File | undefined) => {
    if (!file) return;
    void tapHaptic();
    try {
      const dataUrl = await readImageAsDataUrl(file);
      if (syncMode === "cloud" && onSaveProfile) {
        try {
          const form = new FormData();
          form.append("file", file);
          const response = await fetch("/api/profile/avatar", { method: "POST", body: form });
          if (response.ok) {
            const { url } = (await response.json()) as { url?: string };
            if (url) {
              await onSaveProfile({
                full_name: profile.full_name,
                username: profile.username ?? "",
                avatar_url: url,
              });
              return;
            }
          }
        } catch {
          // No server session: fall through to the device-local avatar.
        }
      }
      saveLocalAvatar(dataUrl);
      setLocalAvatar(dataUrl);
    } catch {
      // Unreadable image: keep the current avatar.
    }
  };

  const toggleHaptics = () => {
    const next = !hapticsOn;
    setHapticsOn(next);
    setHapticsEnabled(next);
    if (next) void tapHaptic();
  };

  const checkUpdates = () => {
    void tapHaptic();
    onClose();
    requestUpdateCheck();
  };

  /* Local contact profiles (#12): only usernames that exist server-side are added. */
  const checkUsername = async (event: FormEvent) => {
    event.preventDefault();
    const username = usernameQuery.trim().toLowerCase();
    if (!/^[a-z0-9_]{3,20}$/.test(username)) {
      setLookup({ found: false, message: "Usernames are 3-20 letters, numbers or _" });
      return;
    }
    if (contacts.some((contact) => contact.username === username)) {
      setLookup({ found: false, message: `@${username} is already in your contacts` });
      return;
    }
    setChecking(true);
    setLookup(null);
    try {
      // Cloud mode asks Supabase directly; the local web build uses the API.
      if (isSupabaseConfigured()) {
        const found = await findProfileByUsername(username);
        setLookup(
          found
            ? {
                found: true,
                message: `${found.full_name} (@${found.username})`,
                profile: { username: found.username, full_name: found.full_name, avatar_url: found.avatar_url },
              }
            : { found: false, message: "User not found" },
        );
        return;
      }
      const response = await fetch(`/api/usernames/check?username=${encodeURIComponent(username)}`);
      if (!response.ok) {
        setLookup({ found: false, message: "Can't check usernames right now - needs a server connection" });
        return;
      }
      const data = (await response.json()) as {
        available?: boolean;
        found?: { username: string; full_name: string; avatar_url: string | null } | null;
        isMe?: boolean;
      };
      if (data.isMe) setLookup({ found: false, message: "That's your own username" });
      else if (data.found) {
        setLookup({
          found: true,
          message: `${data.found.full_name} (@${data.found.username})`,
          profile: data.found,
        });
      } else setLookup({ found: false, message: "User not found" });
    } catch {
      setLookup({ found: false, message: "Can't check usernames offline" });
    } finally {
      setChecking(false);
    }
  };

  const addFoundContact = () => {
    const username = usernameQuery.trim().toLowerCase();
    const found = lookup?.profile;
    setContacts(addContact(username, found?.full_name, found?.avatar_url));
    setLookup(null);
    setUsernameQuery("");
    void tapHaptic();
  };

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          className="fixed inset-0 z-50 flex items-end justify-center"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <button
            type="button"
            aria-label="Close menu"
            onClick={onClose}
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Notes menu"
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", stiffness: 380, damping: 36 }}
            className="relative w-full max-w-md rounded-t-sheet border border-b-0 border-hairline bg-[#121214] px-3 pb-[max(16px,env(safe-area-inset-bottom))] pt-3 shadow-sheet"
          >
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-white/20" />
            <div className="mb-2 flex items-center justify-between px-2">
              {showProfile || showPeople || showTrash ? (
                <button
                  type="button"
                  onClick={() => {
                    setShowProfile(false);
                    setShowPeople(false);
                    setShowTrash(false);
                  }}
                  className="flex items-center gap-2 text-sm text-muted hover:text-chalk"
                >
                  <ArrowLeft size={16} /> Back
                </button>
              ) : (
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">Menu</p>
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="grid size-8 place-items-center rounded-full bg-white/10 text-chalk"
              >
                <X size={15} />
              </button>
            </div>

            {showUpdates ? (
              <div className="px-2 pb-3">
                {changelog.map((entry) => (
                  <section key={entry.version} className="mb-4">
                    <div className="flex items-baseline justify-between px-1">
                      <h3 className="text-sm font-semibold text-chalk">v{entry.version}</h3>
                      <span className="text-[11px] text-muted">{entry.date}</span>
                    </div>
                    <ul className="mt-2 flex flex-col gap-1.5">
                      {entry.items.map((item) => (
                        <li key={item} className="flex gap-2 text-xs leading-relaxed text-muted">
                          <span className="mt-1 size-1.5 shrink-0 rounded-full bg-card-sage" />
                          {item}
                        </li>
                      ))}
                    </ul>
                  </section>
                ))}
              </div>
            ) : showTrash ? (
              <div className="px-2 pb-3">
                <p className="text-xs leading-relaxed text-muted">
                  Deleted notes stay here until you restore them or remove them for good.
                </p>
                <ul className="mt-3 flex flex-col gap-2">
                  {deletedNotes.map((note) => (
                    <li
                      key={note.id}
                      className="flex items-center gap-3 rounded-2xl border border-hairline bg-surface px-3 py-2.5"
                    >
                      <span
                        className="size-3 shrink-0 rounded-full"
                        style={{ backgroundColor: note.color_theme }}
                        aria-hidden
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium text-chalk">
                          {note.title || "Untitled"}
                        </span>
                        <span className="block truncate text-xs text-muted">
                          {note.note_type === "collection" ? "Collection" : note.note_type}
                          {note.deleted_at ? ` · deleted ${relativeTime(note.deleted_at)}` : ""}
                        </span>
                      </span>
                      <button
                        type="button"
                        aria-label={`Restore ${note.title}`}
                        onClick={() => {
                          void tapHaptic();
                          restoreNote(note.id);
                        }}
                        className="grid size-8 shrink-0 place-items-center rounded-full bg-white/10 text-chalk transition hover:bg-white/20"
                      >
                        <RotateCcw size={13} />
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${note.title} forever`}
                        onClick={() => {
                          if (window.confirm(`Delete "${note.title || "Untitled"}" forever? This cannot be undone.`)) {
                            purgeNote(note.id);
                          }
                        }}
                        className="grid size-8 shrink-0 place-items-center rounded-full text-muted transition hover:bg-white/10 hover:text-chalk"
                      >
                        <Trash2 size={13} />
                      </button>
                    </li>
                  ))}
                  {deletedNotes.length === 0 ? (
                    <li className="px-1 text-xs text-muted">Trash is empty.</li>
                  ) : null}
                </ul>
              </div>
            ) : showProfile ? (
              <div className="px-2 pb-3">
                <div className="flex items-center gap-4 rounded-2xl bg-white/5 p-4">
                  <div className="relative shrink-0">
                    {avatarSrc ? (
                      <img
                        src={avatarSrc}
                        alt="Your profile photo"
                        className="size-14 rounded-full object-cover"
                      />
                    ) : (
                      <span className="grid size-14 place-items-center rounded-full bg-card-coral text-lg font-bold text-ink">
                        {initials(profile.full_name)}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => avatarInput.current?.click()}
                      aria-label="Change profile photo"
                      className="absolute -bottom-1 -right-1 grid size-6 place-items-center rounded-full border border-black/10 bg-white text-black shadow"
                    >
                      <Camera size={12} />
                    </button>
                    <input
                      ref={avatarInput}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(event) => {
                        void pickAvatar(event.target.files?.[0]);
                        event.target.value = "";
                      }}
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-lg font-semibold text-chalk">{profile.full_name}</p>
                    <p className="truncate text-sm text-muted">
                      @{profile.username ?? "you"} · {profile.email}
                    </p>
                  </div>
                </div>
                <dl className="mt-4 grid grid-cols-2 gap-3">
                  <div className="rounded-2xl border border-hairline bg-surface p-4">
                    <dt className="text-xs text-muted">Notes</dt>
                    <dd className="text-2xl font-semibold text-chalk">{noteCount}</dd>
                  </div>
                  <div className="rounded-2xl border border-hairline bg-surface p-4">
                    <dt className="text-xs text-muted">Categories</dt>
                    <dd className="text-2xl font-semibold text-chalk">{categoryCount}</dd>
                  </div>
                </dl>
                <p className="mt-4 px-1 text-xs leading-relaxed text-muted">
                  {syncMode === "cloud"
                    ? "Cloud sync is on: notes live in your Supabase project and collaborators see changes in realtime."
                    : "You are working in local mode: notes are stored on this device until Supabase is configured and a session is available."}
                </p>
                {syncMode !== "cloud" ? (
                  <button
                    type="button"
                    onClick={() => {
                      void tapHaptic();
                      setAuthNotice(null);
                      void signInWithGoogle().catch((cause: unknown) => {
                        setAuthNotice(cause instanceof Error ? cause.message : "Google sign-in failed");
                      });
                    }}
                    className="mt-3 flex w-full items-center justify-center gap-2 rounded-2xl bg-white px-4 py-3 text-[13px] font-bold text-[#1f1f1f] transition active:scale-[0.99]"
                  >
                    <svg width="15" height="15" viewBox="0 0 48 48" aria-hidden>
                      <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.9 2.4 30.4 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.2C12.4 13.4 17.7 9.5 24 9.5z" />
                      <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-2.8-.4-4.1H24v8.4h12.8c-.3 2.1-1.7 5.3-4.8 7.4l7.7 6c4.5-4.2 6.8-10.3 6.8-17.7z" />
                      <path fill="#FBBC05" d="M10.5 28.6A14.6 14.6 0 0 1 9.7 24c0-1.6.3-3.1.8-4.6l-7.9-6.2A24 24 0 0 0 0 24c0 3.9.9 7.5 2.6 10.8l7.9-6.2z" />
                      <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.7-6c-2.1 1.4-4.9 2.4-8.2 2.4-6.3 0-11.6-3.9-13.5-9.9l-7.9 6.2C6.5 42.6 14.6 48 24 48z" />
                    </svg>
                    Sign in with Google
                  </button>
                ) : null}
                {authNotice ? (
                  <p role="status" className="mt-2 px-1 text-[11px] leading-relaxed text-card-solar">
                    {authNotice}
                  </p>
                ) : null}
                {syncMode !== "cloud" ? (
                  <div className="mt-3 rounded-2xl border border-hairline bg-surface p-3">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">
                      Google sign-in server
                    </p>
                    {supabaseConnected ? (
                      <div className="mt-1.5">
                        <p className="text-[11px] leading-relaxed text-card-sage">
                          Connected{supabaseSource === "device" ? " (saved on this device)" : ""} - Google sign-in can
                          use it.
                        </p>
                        <div className="mt-2 flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => window.location.reload()}
                            className="rounded-full bg-white px-3 py-1.5 text-[11px] font-bold text-black transition active:scale-95"
                          >
                            Reload to apply
                          </button>
                          {supabaseSource === "device" ? (
                            <button
                              type="button"
                              onClick={() => {
                                setSupabaseRuntimeConfig("", "");
                                setSupabaseConnected(isSupabaseConfigured());
                                setSupabaseSource(supabaseConfigSource());
                                setSupabaseUrlInput("");
                                setSupabaseKeyInput("");
                                setAuthNotice("Disconnected. Reload to go back to on-device accounts.");
                              }}
                              className="rounded-full border border-hairline px-3 py-1.5 text-[11px] font-semibold text-muted transition hover:text-chalk active:scale-95"
                            >
                              Disconnect
                            </button>
                          ) : null}
                        </div>
                      </div>
                    ) : (
                      <form
                        className="mt-1.5 flex flex-col gap-1.5"
                        onSubmit={(event) => {
                          event.preventDefault();
                          setSupabaseRuntimeConfig(supabaseUrlInput, supabaseKeyInput);
                          const nowConnected = isSupabaseConfigured();
                          setSupabaseConnected(nowConnected);
                          setSupabaseSource(supabaseConfigSource());
                          setAuthNotice(
                            nowConnected
                              ? "Saved. Reload the app, then Continue with Google works."
                              : "Paste both the project URL and the anon key.",
                          );
                        }}
                      >
                        <input
                          value={supabaseUrlInput}
                          onChange={(event) => setSupabaseUrlInput(event.target.value)}
                          placeholder="https://your-project.supabase.co"
                          aria-label="Supabase project URL"
                          autoCapitalize="none"
                          autoCorrect="off"
                          className="rounded-full border border-hairline bg-canvas px-3 py-2 text-[12px] text-chalk outline-none placeholder:text-muted/70 focus:border-white/40"
                        />
                        <input
                          value={supabaseKeyInput}
                          onChange={(event) => setSupabaseKeyInput(event.target.value)}
                          placeholder="anon public key"
                          aria-label="Supabase anon key"
                          autoCapitalize="none"
                          autoCorrect="off"
                          className="rounded-full border border-hairline bg-canvas px-3 py-2 text-[12px] text-chalk outline-none placeholder:text-muted/70 focus:border-white/40"
                        />
                        <button
                          type="submit"
                          className="rounded-full bg-white px-3 py-1.5 text-[11px] font-bold text-black transition active:scale-95"
                        >
                          Connect
                        </button>
                        <p className="text-[10px] leading-relaxed text-muted">
                          From your Supabase project: Settings - API. Enable the Google provider to sign in with
                          Gmail.
                        </p>
                      </form>
                    )}
                  </div>
                ) : null}
                <div className="mt-4 flex flex-col gap-2">
                  <div
                    role="radiogroup"
                    aria-label="Appearance"
                    className="flex items-center gap-3 rounded-2xl border border-hairline bg-surface px-4 py-3"
                  >
                    {theme === "light" ? <Sun size={16} className="text-muted" /> : <Moon size={16} className="text-muted" />}
                    <span className="flex-1 text-sm font-medium text-chalk">Appearance</span>
                    <span className="flex rounded-full bg-black/20 p-0.5">
                      {(["dark", "light"] as const).map((option) => (
                        <button
                          key={option}
                          type="button"
                          role="radio"
                          aria-checked={theme === option}
                          aria-label={`${option === "dark" ? "Dark" : "Light"} appearance`}
                          onClick={() => {
                            void tapHaptic();
                            setTheme(option);
                            applyTheme(option);
                          }}
                          className={`rounded-full px-3 py-1 text-[11px] font-semibold capitalize transition ${
                            theme === option ? "bg-white text-black shadow" : "text-muted hover:text-chalk"
                          }`}
                        >
                          {option}
                        </button>
                      ))}
                    </span>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={hapticsOn}
                    onClick={() => {
                      toggleHaptics();
                    }}
                    className="flex w-full items-center gap-3 rounded-2xl border border-hairline bg-surface px-4 py-3 text-left transition active:scale-[0.99]"
                  >
                    <Vibrate size={16} className="text-muted" />
                    <span className="flex-1 text-sm font-medium text-chalk">Haptic feedback</span>
                    <span
                      aria-hidden
                      className={`h-6 w-11 rounded-full p-0.5 transition-colors ${
                        hapticsOn ? "bg-card-sage" : "bg-white/15"
                      }`}
                    >
                      <span
                        className={`block size-5 rounded-full bg-white transition-transform ${
                          hapticsOn ? "translate-x-5" : "translate-x-0"
                        }`}
                      />
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={checkUpdates}
                    className="flex w-full items-center gap-3 rounded-2xl border border-hairline bg-surface px-4 py-3 text-left transition active:scale-[0.99]"
                  >
                    <RefreshCw size={16} className="text-muted" />
                    <span className="flex-1 text-sm font-medium text-chalk">Check for updates</span>
                    <ChevronRight size={16} className="text-muted" />
                  </button>
                  {onSignOut ? (
                    <button
                      type="button"
                      onClick={() => {
                        void tapHaptic();
                        void onSignOut().then(() => onClose());
                      }}
                      className="flex w-full items-center gap-3 rounded-2xl border border-hairline bg-surface px-4 py-3 text-left transition active:scale-[0.99]"
                    >
                      <LogOut size={16} className="text-muted" />
                      <span className="flex-1 text-sm font-medium text-chalk">Sign out</span>
                      <ChevronRight size={16} className="text-muted" />
                    </button>
                  ) : null}
                </div>
              </div>
            ) : showPeople ? (
              <div className="px-2 pb-3">
                <p className="text-xs leading-relaxed text-muted">
                  Contacts are saved on this device. Add someone by their username - only existing
                  users can be added.
                </p>
                <form onSubmit={(event) => void checkUsername(event)} className="mt-3 flex gap-2">
                  <input
                    value={usernameQuery}
                    onChange={(event) => {
                      setUsernameQuery(event.target.value);
                      setLookup(null);
                    }}
                    placeholder="username"
                    aria-label="Username to add"
                    autoCapitalize="none"
                    autoCorrect="off"
                    className="min-w-0 flex-1 rounded-full border border-hairline bg-[#0f0f11] px-4 py-2.5 text-sm text-chalk placeholder:text-muted/70 outline-none focus:border-white/40"
                  />
                  <button
                    type="submit"
                    disabled={checking || usernameQuery.trim().length === 0}
                    className="rounded-full bg-white px-4 py-2.5 text-sm font-semibold text-black transition active:scale-[0.98] disabled:opacity-50"
                  >
                    {checking ? "Checking…" : "Check"}
                  </button>
                </form>
                {lookup ? (
                  <div role="status" className="mt-2 flex items-center gap-2 px-1 text-xs text-muted">
                    {lookup.profile?.avatar_url ? (
                      <img
                        src={lookup.profile.avatar_url}
                        alt=""
                        className="size-6 shrink-0 rounded-full object-cover"
                      />
                    ) : null}
                    <span className={lookup.found ? "text-card-sage" : undefined}>{lookup.message}</span>
                    {lookup.found ? (
                      <button
                        type="button"
                        onClick={addFoundContact}
                        className="rounded-full border border-hairline px-3 py-1 text-[11px] font-medium text-chalk transition hover:bg-white/10"
                      >
                        Add contact
                      </button>
                    ) : null}
                  </div>
                ) : null}
                <ul className="mt-4 flex flex-col gap-2">
                  {contacts.map((contact) => (
                    <li
                      key={contact.username}
                      className="flex items-center gap-3 rounded-2xl border border-hairline bg-surface px-4 py-3"
                    >
                      {contact.avatarUrl ? (
                        <img
                          src={contact.avatarUrl}
                          alt=""
                          className="size-9 shrink-0 rounded-full object-cover"
                        />
                      ) : (
                        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-card-sky text-xs font-bold text-ink">
                          {contact.username.slice(0, 2).toUpperCase()}
                        </span>
                      )}
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium text-chalk">
                          {contact.displayName}
                        </span>
                        <span className="block truncate text-xs text-muted">@{contact.username}</span>
                      </span>
                      <button
                        type="button"
                        aria-label={`Remove @${contact.username}`}
                        onClick={() => setContacts(removeContact(contact.username))}
                        className="grid size-7 place-items-center rounded-full bg-white/10 text-muted transition hover:text-chalk"
                      >
                        <X size={13} />
                      </button>
                    </li>
                  ))}
                  {contacts.length === 0 ? (
                    <li className="px-1 text-xs text-muted">No contacts yet.</li>
                  ) : null}
                </ul>
              </div>
            ) : (
              <div className="flex flex-col gap-1 pb-2">
                <MenuRow
                  icon={Sparkles}
                  label="Re-sort All with AI"
                  hint="Re-file notes into the best matching category"
                  onClick={onSortWithAI}
                />
                <MenuRow
                  icon={LayoutList}
                  label={viewMode === "grid" ? "Switch to List View" : "Switch to Grid View"}
                  hint={viewMode === "grid" ? "Compact rows" : "Bento cards"}
                  onClick={onToggleView}
                />
                <MenuRow
                  icon={Tags}
                  label="Manage Categories"
                  hint={`${categoryCount} categories`}
                  onClick={onManageCategories}
                />
                <MenuRow
                  icon={Trash2}
                  label="Recently deleted"
                  hint={deletedNotes.length ? `${deletedNotes.length} in the trash` : "Trash is empty"}
                  onClick={() => setShowTrash(true)}
                />
                <MenuRow
                  icon={Users}
                  label="People"
                  hint={contacts.length ? `${contacts.length} contacts` : "Find people to share with"}
                  onClick={() => setShowPeople(true)}
                />
                <MenuRow
                  icon={History}
                  label="What's new"
                  hint={`v${changelog[0]?.version ?? "1.0"}`}
                  onClick={() => setShowUpdates(true)}
                />
                <MenuRow
                  icon={UserRound}
                  label="User Profile / Settings"
                  hint={profile.full_name}
                  onClick={() => setShowProfile(true)}
                />
              </div>
            )}
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
