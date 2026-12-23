"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Check, Copy, FileDown, Images, Link2, Loader2, UserPlus, X } from "lucide-react";
import { useEffect, useState } from "react";
import { exportNotePageImages, exportNoteToPdf, zipFiles } from "@/lib/export";
import { commitHaptic, tapHaptic } from "@/lib/native/haptics";
import { shareBlob } from "@/lib/native/native-file";
import { useNotes } from "@/lib/store";
import type { ShareLink } from "@/lib/repository";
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
  const [exporting, setExporting] = useState<"pdf" | "pages" | null>(null);
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  const people = collaborators.filter((person) => person.note_id === note.id);

  useEffect(() => {
    if (!open) return;
    setCopied(false);
    void refreshCollaborators(note.id).catch(() => {
      /* not connected: the list stays empty */
    });
  }, [open, note.id, refreshCollaborators]);

  const shareLink = link
    ? `${typeof window !== "undefined" ? window.location.origin : ""}/share?token=${link.token}`
    : "";

  const invite = async () => {
    void commitHaptic();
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
    void tapHaptic();
    setBusy("link");
    setError(null);
    try {
      const created = await createShareLink(note.id, nextRole);
      if (!created) {
        setError("Sign in again to create share links.");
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
    void tapHaptic();
    try {
      await navigator.clipboard.writeText(shareLink);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const fileSlug =
    note.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 40) || "note";

  const exportPdf = async () => {
    if (exporting) return;
    void commitHaptic();
    setExporting("pdf");
    setExportNotice(null);
    setError(null);
    try {
      const blob = await exportNoteToPdf(note);
      const how = await shareBlob(blob, `${fileSlug}.pdf`, "application/pdf");
      setExportNotice(how === "shared" ? "PDF ready - pick where to send it." : "PDF downloaded.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not export the PDF");
    } finally {
      setExporting(null);
    }
  };

  const exportPages = async () => {
    if (exporting) return;
    void commitHaptic();
    setExporting("pages");
    setExportNotice(null);
    setError(null);
    try {
      const pages = await exportNotePageImages(note);
      if (pages.length === 0) throw new Error("Nothing to export");
      if (pages.length === 1) {
        const how = await shareBlob(pages[0].blob, pages[0].name, "image/png");
        setExportNotice(how === "shared" ? "Page image ready to share." : "Page image downloaded.");
      } else {
        const zip = await zipFiles(pages);
        const how = await shareBlob(zip, `${fileSlug}-pages.zip`, "application/zip");
        setExportNotice(how === "shared" ? `${pages.length} page images zipped - pick where to send it.` : `${pages.length} page images downloaded as a zip.`);
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not export the pages");
    } finally {
      setExporting(null);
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

            <div className="mt-2 rounded-2xl border border-ink/10 bg-white/35 p-3">
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-soft">
                Export · uneditable copy
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => void exportPdf()}
                  disabled={exporting !== null}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-full bg-ink px-3 py-2.5 text-[12px] font-bold text-card-cream transition active:scale-95 disabled:opacity-40"
                >
                  {exporting === "pdf" ? <Loader2 size={13} className="animate-spin" /> : <FileDown size={13} />}
                  PDF
                </button>
                <button
                  type="button"
                  onClick={() => void exportPages()}
                  disabled={exporting !== null}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-full border border-ink/20 bg-white/50 px-3 py-2.5 text-[12px] font-bold text-ink transition active:scale-95 disabled:opacity-40"
                >
                  {exporting === "pages" ? <Loader2 size={13} className="animate-spin" /> : <Images size={13} />}
                  Pages (PNG)
                </button>
              </div>
              {exportNotice ? <p className="mt-2 text-[11px] font-medium text-ink-soft">{exportNotice}</p> : null}
            </div>

            {error ? <p className="mt-2 text-[11px] leading-relaxed text-[#9B3B2E]">{error}</p> : null}
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
