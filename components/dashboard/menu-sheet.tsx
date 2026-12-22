"use client";

import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  Camera,
  ChevronRight,
  History,
  LayoutList,
  RefreshCw,
  RotateCcw,
  Sparkles,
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
import { changelog } from "@/lib/changelog";
import { checkUpdateStatus, openStore } from "@/lib/native/app-update";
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
      onClick={onClick}
      className="flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-left transition hover:bg-white/5 active:scale-[0.99]"
    >
      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-white/10 text-white">
        <Icon size={18} />
      </span>
      <span className="flex-1">
        <span className="block text-[15px] font-medium text-white">{label}</span>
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
}: MenuSheetProps) {
  const [showProfile, setShowProfile] = useState(false);
  const [showPeople, setShowPeople] = useState(false);
  const [showUpdates, setShowUpdates] = useState(false);
  const [showTrash, setShowTrash] = useState(false);
  const { deletedNotes, restoreNote, purgeNote } = useNotes();
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [usernameQuery, setUsernameQuery] = useState("");
  const [checking, setChecking] = useState(false);
  const [lookup, setLookup] = useState<{ found: boolean; message: string } | null>(null);
  const [hapticsOn, setHapticsOn] = useState(true);
  const [updateStatus, setUpdateStatus] = useState<string | null>(null);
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

  const checkUpdates = async () => {
    void tapHaptic();
    setUpdateStatus("Checking...");
    const status = await checkUpdateStatus();
    if (!status) {
      setUpdateStatus("Can't check here - updates come from the store build.");
      return;
    }
    if (status.available) {
      setUpdateStatus(`Version ${status.availableVersion ?? "new"} is available. Opening the store...`);
      void openStore();
      return;
    }
    setUpdateStatus(`You're on the latest version (${status.currentVersion ?? "current"}).`);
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
      const response = await fetch(`/api/usernames/check?username=${encodeURIComponent(username)}`);
      if (!response.ok) {
        setLookup({ found: false, message: "Can't check usernames right now - needs a server connection" });
        return;
      }
      const data = (await response.json()) as { available?: boolean };
      if (data.available === false) setLookup({ found: true, message: `@${username} exists` });
      else setLookup({ found: false, message: "User not found" });
    } catch {
      setLookup({ found: false, message: "Can't check usernames offline" });
    } finally {
      setChecking(false);
    }
  };

  const addFoundContact = () => {
    const username = usernameQuery.trim().toLowerCase();
    setContacts(addContact(username));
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
                  className="flex items-center gap-2 text-sm text-muted hover:text-white"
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
                className="grid size-8 place-items-center rounded-full bg-white/10 text-white"
              >
                <X size={15} />
              </button>
            </div>

            {showUpdates ? (
              <div className="px-2 pb-3">
                {changelog.map((entry) => (
                  <section key={entry.version} className="mb-4">
                    <div className="flex items-baseline justify-between px-1">
                      <h3 className="text-sm font-semibold text-white">v{entry.version}</h3>
                      <span className="text-[11px] text-muted">{entry.date}</span>
                    </div>
                    <ul className="mt-2 flex flex-col gap-1.5">
                      {entry.items.map((item) => (
                        <li key={item} className="flex gap-2 text-xs leading-relaxed text-muted">
                          <span className="mt-1 size-1.5 shrink-0 rounded-full bg-card-lime" />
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
                        <span className="block truncate text-sm font-medium text-white">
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
                        className="grid size-8 shrink-0 place-items-center rounded-full bg-white/10 text-white transition hover:bg-white/20"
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
                        className="grid size-8 shrink-0 place-items-center rounded-full text-muted transition hover:bg-white/10 hover:text-white"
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
                    <p className="truncate text-lg font-semibold text-white">{profile.full_name}</p>
                    <p className="truncate text-sm text-muted">
                      @{profile.username ?? "you"} · {profile.email}
                    </p>
                  </div>
                </div>
                <dl className="mt-4 grid grid-cols-2 gap-3">
                  <div className="rounded-2xl border border-hairline bg-surface p-4">
                    <dt className="text-xs text-muted">Notes</dt>
                    <dd className="text-2xl font-semibold text-white">{noteCount}</dd>
                  </div>
                  <div className="rounded-2xl border border-hairline bg-surface p-4">
                    <dt className="text-xs text-muted">Categories</dt>
                    <dd className="text-2xl font-semibold text-white">{categoryCount}</dd>
                  </div>
                </dl>
                <p className="mt-4 px-1 text-xs leading-relaxed text-muted">
                  {syncMode === "cloud"
                    ? "Cloud sync is on: notes live in your Supabase project and collaborators see changes in realtime."
                    : "You are working in local mode: notes are stored on this device until Supabase is configured and a session is available."}
                </p>
                <div className="mt-4 flex flex-col gap-2">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={hapticsOn}
                    onClick={toggleHaptics}
                    className="flex w-full items-center gap-3 rounded-2xl border border-hairline bg-surface px-4 py-3 text-left transition active:scale-[0.99]"
                  >
                    <Vibrate size={16} className="text-muted" />
                    <span className="flex-1 text-sm font-medium text-white">Haptic feedback</span>
                    <span
                      aria-hidden
                      className={`h-6 w-11 rounded-full p-0.5 transition-colors ${
                        hapticsOn ? "bg-card-lime" : "bg-white/15"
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
                    onClick={() => void checkUpdates()}
                    className="flex w-full items-center gap-3 rounded-2xl border border-hairline bg-surface px-4 py-3 text-left transition active:scale-[0.99]"
                  >
                    <RefreshCw size={16} className="text-muted" />
                    <span className="flex-1 text-sm font-medium text-white">Check for updates</span>
                    <ChevronRight size={16} className="text-muted" />
                  </button>
                  {updateStatus ? (
                    <p role="status" className="px-1 text-xs text-muted">
                      {updateStatus}
                    </p>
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
                    className="min-w-0 flex-1 rounded-full border border-hairline bg-[#0f0f11] px-4 py-2.5 text-sm text-white placeholder:text-muted/70 outline-none focus:border-white/40"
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
                    <span className={lookup.found ? "text-card-lime" : undefined}>{lookup.message}</span>
                    {lookup.found ? (
                      <button
                        type="button"
                        onClick={addFoundContact}
                        className="rounded-full border border-hairline px-3 py-1 text-[11px] font-medium text-white transition hover:bg-white/10"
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
                      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-card-sky text-xs font-bold text-ink">
                        {contact.username.slice(0, 2).toUpperCase()}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium text-white">
                          {contact.displayName}
                        </span>
                        <span className="block truncate text-xs text-muted">@{contact.username}</span>
                      </span>
                      <button
                        type="button"
                        aria-label={`Remove @${contact.username}`}
                        onClick={() => setContacts(removeContact(contact.username))}
                        className="grid size-7 place-items-center rounded-full bg-white/10 text-muted transition hover:text-white"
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
