"use client";

import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  ChevronRight,
  LayoutList,
  RefreshCw,
  Sparkles,
  Tags,
  UserRound,
  Vibrate,
  X,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useState } from "react";
import { checkUpdateStatus, openStore } from "@/lib/native/app-update";
import { hapticsEnabled, setHapticsEnabled, tapHaptic } from "@/lib/native/haptics";
import type { Profile, ViewMode } from "@/lib/types";
import { initials } from "@/lib/utils";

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
}: MenuSheetProps) {
  const [showProfile, setShowProfile] = useState(false);
  const [hapticsOn, setHapticsOn] = useState(true);
  const [updateStatus, setUpdateStatus] = useState<string | null>(null);

  useEffect(() => {
    if (!open) setShowProfile(false);
    else setHapticsOn(hapticsEnabled());
  }, [open]);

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
              {showProfile ? (
                <button
                  type="button"
                  onClick={() => setShowProfile(false)}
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

            {showProfile ? (
              <div className="px-2 pb-3">
                <div className="flex items-center gap-4 rounded-2xl bg-white/5 p-4">
                  <span className="grid size-14 place-items-center rounded-full bg-card-coral text-lg font-bold text-ink">
                    {initials(profile.full_name)}
                  </span>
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
