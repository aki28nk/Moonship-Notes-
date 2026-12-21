"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Check, Copy, Link2, Loader2, UserPlus, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useNotes } from "@/lib/store";
import type { ShareLink } from "@/lib/supabase/notes-repository";
import type { CollaboratorRole, Note } from "@/lib/types";
import { cn, initials } from "@/lib/utils";

interface ShareSheetProps {
  open: boolean;
  onClose: () => void;
  note: Note;
}

const AVATAR_COLORS = ["#E67550", "#9EC5E5", "#B8E068", "#F8D856", "#C9A7E8"];

export function ShareSheet({ open, onClose, note }: ShareSheetProps) {
  const { collaborators, profile, inviteCollaborator, createShareLink, refreshCollaborators } =
    useNotes();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<CollaboratorRole>("editor");
  const [linkRole, setLinkRole] = useState<CollaboratorRole>("viewer");
  const [link, setLink] = useState<ShareLink | null>(null);
  const [busy, setBusy] = useState<"invite" | "link" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const people = collaborators.filter((person) => person.note_id === note.id);

  useEffect(() => {
    if (!open) return;
    setCopied(false);
    void refreshCollaborators(note.id).catch(() => {
      /* local demo mode has no backend - the list stays empty */
    });
  }, [open, note.id, refreshCollaborators]);

  const shareLink = link
    ? `${typeof window !== "undefined" ? window.location.origin : ""}/share?token=${link.token}`
    : "";

  const invite = async () => {
    const trimmed = email.trim().toLowerCase();
    if (!trimmed.includes("@")) return;
    setBusy("invite");
    setError(null);
    try {
      await inviteCollaborator(note.id, trimmed, role);
      setEmail("");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not invite that person");
    } finally {
      setBusy(null);
    }
  };

  const makeLink = async (nextRole: CollaboratorRole = linkRole) => {
    setBusy("link");
    setError(null);
    try {
      const created = await createShareLink(note.id, nextRole);
      if (!created) {
        setError("Connect Supabase and sign in to create share links.");
        return;
      }
      setLink(created);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not create the link");
    } finally {
      setBusy(null);
    }
  };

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

            <ul className="mb-3 flex max-h-48 flex-col gap-1 overflow-y-auto">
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
              {people.length === 0 ? (
                <li className="rounded-2xl border border-dashed border-ink/15 px-3 py-3 text-center text-[12px] text-ink-soft">
                  No one else has this note yet.
                </li>
              ) : null}
            </ul>

            <div className="mb-2 flex items-center gap-2">
              <input
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") void invite();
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
                onClick={() => void invite()}
                disabled={!email.includes("@") || busy === "invite"}
                aria-label="Send invite"
                className="grid size-10 shrink-0 place-items-center rounded-full bg-ink text-card-cream transition active:scale-90 disabled:opacity-35"
              >
                {busy === "invite" ? <Loader2 size={16} className="animate-spin" /> : <UserPlus size={17} />}
              </button>
            </div>

            <div className="rounded-2xl border border-ink/10 bg-white/35 p-3">
              <p className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-soft">
                <Link2 size={12} /> Share link · {link?.role ?? linkRole} access
              </p>
              <div className="flex items-center gap-2">
                <code className="min-w-0 flex-1 truncate rounded-full bg-white/60 px-3 py-2 text-[11px] text-ink/70">
                  {shareLink || "No link yet"}
                </code>
                {link ? (
                  <button
                    type="button"
                    onClick={() => void copyLink()}
                    className={cn(
                      "flex shrink-0 items-center gap-1.5 rounded-full px-3 py-2 text-[11px] font-bold transition active:scale-95",
                      copied ? "bg-[#B8E068] text-ink" : "bg-ink text-card-cream",
                    )}
                  >
                    {copied ? <Check size={12} /> : <Copy size={12} />}
                    {copied ? "Copied" : "Copy"}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => void makeLink()}
                    disabled={busy === "link"}
                    className="flex shrink-0 items-center gap-1.5 rounded-full bg-ink px-3 py-2 text-[11px] font-bold text-card-cream transition active:scale-95 disabled:opacity-40"
                  >
                    {busy === "link" ? <Loader2 size={12} className="animate-spin" /> : <Link2 size={12} />}
                    Create
                  </button>
                )}
              </div>
              <div className="mt-2 flex gap-1.5">
                {(["viewer", "editor"] as CollaboratorRole[]).map((option) => (
                  <button
                    key={option}
                    type="button"
                    onClick={() => {
                      setLinkRole(option);
                      if (link) void makeLink(option);
                    }}
                    aria-pressed={(link?.role ?? linkRole) === option}
                    className={cn(
                      "rounded-full px-3 py-1 text-[11px] font-semibold capitalize transition",
                      (link?.role ?? linkRole) === option
                        ? "bg-ink text-card-cream"
                        : "bg-white/50 text-ink/60 hover:bg-white/80",
                    )}
                  >
                    {option}
                  </button>
                ))}
              </div>
            </div>

            {error ? <p className="mt-2 text-[11px] leading-relaxed text-[#9B3B2E]">{error}</p> : null}
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
