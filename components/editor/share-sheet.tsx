"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Check, Copy, Link2, UserPlus, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useNotes } from "@/lib/store";
import type { CollaboratorRole, Note } from "@/lib/types";
import { cn, initials, uid } from "@/lib/utils";

interface ShareSheetProps {
  open: boolean;
  onClose: () => void;
  note: Note;
}

const AVATAR_COLORS = ["#E67550", "#9EC5E5", "#B8E068", "#F8D856", "#C9A7E8"];

export function ShareSheet({ open, onClose, note }: ShareSheetProps) {
  const { collaborators, profile } = useNotes();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<CollaboratorRole>("editor");
  const [linkRole, setLinkRole] = useState<CollaboratorRole>("viewer");
  const [token, setToken] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [invited, setInvited] = useState<Array<{ email: string; role: CollaboratorRole }>>([]);

  const people = collaborators.filter((person) => person.note_id === note.id);

  useEffect(() => {
    if (open && !token) setToken(uid("share").replace("share-", ""));
    if (open) setCopied(false);
  }, [open, token]);

  const shareLink =
    token && typeof window !== "undefined"
      ? `${window.location.origin}/notes?id=${note.id}&share=${token}`
      : "";

  const copyLink = async () => {
    if (!shareLink) return;
    try {
      await navigator.clipboard.writeText(shareLink);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const invite = () => {
    const trimmed = email.trim().toLowerCase();
    if (!trimmed || !trimmed.includes("@")) return;
    setInvited((prev) =>
      prev.some((person) => person.email === trimmed) ? prev : [...prev, { email: trimmed, role }],
    );
    setEmail("");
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
            aria-label="Close share sheet"
            onClick={onClose}
            className="absolute inset-0 bg-black/45 backdrop-blur-[2px]"
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={`Share ${note.title}`}
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", stiffness: 380, damping: 36 }}
            className="relative w-full max-w-md rounded-t-sheet border border-b-0 border-ink/10 bg-card-cream px-4 pb-[max(20px,env(safe-area-inset-bottom))] pt-3 text-ink shadow-sheet"
          >
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-ink/15" />
            <div className="mb-3 flex items-center justify-between">
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-soft">Share to</p>
                <p className="truncate text-[17px] font-semibold">{note.title}</p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="grid size-8 place-items-center rounded-full bg-ink/10 text-ink"
              >
                <X size={15} />
              </button>
            </div>

            <ul className="mb-3 flex flex-col gap-1">
              <li className="flex items-center gap-3 rounded-2xl bg-white/45 px-3 py-2.5">
                <span className="grid size-9 place-items-center rounded-full bg-ink text-[11px] font-bold text-card-cream">
                  {initials(profile.full_name)}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14px] font-medium">{profile.full_name} (you)</p>
                  <p className="truncate text-[11px] text-ink-soft">{profile.email}</p>
                </div>
                <span className="rounded-full bg-ink px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-card-cream">
                  Owner
                </span>
              </li>
              {people.map((person, index) => (
                <li key={person.id} className="flex items-center gap-3 rounded-2xl bg-white/45 px-3 py-2.5">
                  <span
                    className="grid size-9 place-items-center rounded-full text-[11px] font-bold text-ink"
                    style={{ backgroundColor: AVATAR_COLORS[index % AVATAR_COLORS.length] }}
                  >
                    {initials(person.profile.full_name)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14px] font-medium">{person.profile.full_name}</p>
                    <p className="truncate text-[11px] text-ink-soft">{person.profile.email}</p>
                  </div>
                  <span className="rounded-full bg-ink/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-ink/70">
                    {person.role}
                  </span>
                </li>
              ))}
              {invited.map((person) => (
                <li key={person.email} className="flex items-center gap-3 rounded-2xl bg-white/25 px-3 py-2.5">
                  <span className="grid size-9 place-items-center rounded-full bg-ink/10 text-[11px] font-bold text-ink/60">
                    {initials(person.email)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14px] font-medium">{person.email}</p>
                    <p className="text-[11px] text-ink-soft">Invite pending · {person.role}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setInvited((prev) => prev.filter((entry) => entry.email !== person.email))}
                    aria-label={`Cancel invite to ${person.email}`}
                    className="text-[11px] font-semibold text-ink/50 underline-offset-2 hover:underline"
                  >
                    Cancel
                  </button>
                </li>
              ))}
            </ul>

            <div className="mb-3 flex items-center gap-2">
              <input
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") invite();
                }}
                type="email"
                inputMode="email"
                placeholder="Invite by email"
                aria-label="Invite by email"
                className="min-w-0 flex-1 rounded-full border border-ink/15 bg-white/50 px-4 py-2.5 text-[14px] outline-none placeholder:text-ink-soft/70 focus:border-ink/40"
              />
              <select
                value={role}
                onChange={(event) => setRole(event.target.value as CollaboratorRole)}
                aria-label="Invite role"
                className="rounded-full border border-ink/15 bg-white/50 px-2 py-2.5 text-[12px] font-medium outline-none"
              >
                <option value="editor">Editor</option>
                <option value="viewer">Viewer</option>
              </select>
              <button
                type="button"
                onClick={invite}
                disabled={!email.includes("@")}
                aria-label="Send invite"
                className="grid size-10 shrink-0 place-items-center rounded-full bg-ink text-card-cream transition active:scale-90 disabled:opacity-35"
              >
                <UserPlus size={17} />
              </button>
            </div>

            <div className="rounded-2xl border border-ink/10 bg-white/35 p-3">
              <p className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-soft">
                <Link2 size={12} /> Share link · {linkRole} access
              </p>
              <div className="flex items-center gap-2">
                <code className="min-w-0 flex-1 truncate rounded-full bg-white/60 px-3 py-2 text-[11px] text-ink/70">
                  {shareLink || "Generating link…"}
                </code>
                <button
                  type="button"
                  onClick={copyLink}
                  className={cn(
                    "flex shrink-0 items-center gap-1.5 rounded-full px-3 py-2 text-[11px] font-bold transition active:scale-95",
                    copied ? "bg-[#B8E068] text-ink" : "bg-ink text-card-cream",
                  )}
                >
                  {copied ? <Check size={12} /> : <Copy size={12} />}
                  {copied ? "Copied" : "Copy"}
                </button>
              </div>
              <div className="mt-2 flex gap-1.5">
                {(["viewer", "editor"] as CollaboratorRole[]).map((option) => (
                  <button
                    key={option}
                    type="button"
                    onClick={() => setLinkRole(option)}
                    aria-pressed={linkRole === option}
                    className={cn(
                      "rounded-full px-3 py-1 text-[11px] font-semibold capitalize transition",
                      linkRole === option ? "bg-ink text-card-cream" : "bg-white/50 text-ink/60 hover:bg-white/80",
                    )}
                  >
                    {option}
                  </button>
                ))}
              </div>
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
