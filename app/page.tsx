"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Search, X } from "lucide-react";
import { ActionDock } from "@/components/dashboard/action-dock";
import { CreateNoteSheet } from "@/components/dashboard/create-note-sheet";
import { DashboardHeader } from "@/components/dashboard/dashboard-header";
import { FilterBar } from "@/components/dashboard/filter-bar";
import { ManageCategories } from "@/components/dashboard/manage-categories";
import { MenuSheet } from "@/components/dashboard/menu-sheet";
import { NoteGrid, NoteGridSkeleton } from "@/components/dashboard/note-grid";
import { VoiceModal } from "@/components/dashboard/voice-modal";
import { applyStatusBar } from "@/lib/native/status-bar";
import { useNotes } from "@/lib/store";

export default function DashboardPage() {
  const router = useRouter();
  const {
    hydrated,
    notes,
    categories,
    profile,
    viewMode,
    activeFilter,
    setActiveFilter,
    setViewMode,
    notesForFilter,
    searchNotes,
    filterCounts,
    sortWithAI,
    saveProfile,
    syncMode,
    signOut,
  } = useNotes();
  const [menuOpen, setMenuOpen] = useState(false);
  const [categoriesOpen, setCategoriesOpen] = useState(false);
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const touchStart = useRef<{ x: number; y: number } | null>(null);

  // #1: the status bar takes the current canvas colour, gradient-matched.
  useEffect(() => {
    const sync = () => {
      const theme = document.documentElement.dataset.theme === "light" ? "light" : "dark";
      void applyStatusBar(theme === "light" ? "#F3EEE0" : "#0A0A0A", theme === "light");
    };
    sync();
    window.addEventListener("moonship:theme-change", sync);
    return () => window.removeEventListener("moonship:theme-change", sync);
  }, []);

  // Swipe right-to-left anywhere on the dashboard opens the menu (#51).
  const onTouchStart = (event: React.TouchEvent) => {
    const touch = event.touches[0];
    touchStart.current = { x: touch.clientX, y: touch.clientY };
  };
  const onTouchEnd = (event: React.TouchEvent) => {
    const start = touchStart.current;
    touchStart.current = null;
    if (!start) return;
    const touch = event.changedTouches[0];
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (dx < -60 && Math.abs(dy) < 60 && Math.abs(dx) > Math.abs(dy) * 1.5) setMenuOpen(true);
  };

  // First run: show the intro once. The flag is local to the device.
  useEffect(() => {
    try {
      if (!window.localStorage.getItem("moonship:intro-v1")) router.replace("/welcome");
    } catch {
      // Storage disabled: skip the intro rather than loop on it.
    }
  }, [router]);
  const [toast, setToast] = useState<string | null>(null);
  const [query, setQuery] = useState("");

  const flash = (message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(null), 2200);
  };

  const searching = query.trim().length > 0;
  const visible = searching ? searchNotes(query) : notesForFilter(activeFilter);

  return (
    <main
      className="dot-grid relative mx-auto min-h-dvh w-full max-w-3xl"
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
    >
      <DashboardHeader onOpenMenu={() => setMenuOpen(true)} />

      <div className="px-5 pt-1">
        <div className="flex items-center gap-2 rounded-full border border-hairline bg-surface px-4 py-2.5 text-muted focus-within:border-[#3a3a3f]">
          <Search size={15} aria-hidden />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search notes"
            aria-label="Search notes"
            className="min-w-0 flex-1 bg-transparent text-[14px] text-white outline-none placeholder:text-muted"
          />
          {searching ? (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Clear search"
              className="grid size-6 place-items-center rounded-full text-muted transition hover:bg-white/10 hover:text-white"
            >
              <X size={13} />
            </button>
          ) : null}
        </div>
      </div>

      <FilterBar
        categories={categories}
        activeFilter={activeFilter}
        counts={filterCounts()}
        onSelect={setActiveFilter}
      />

      {hydrated ? (
        <NoteGrid
          notes={visible}
          viewMode={viewMode}
          emptyTitle={searching ? "No notes match" : undefined}
          emptyHint={searching ? "Try a different word or clear the search." : undefined}
        />
      ) : (
        <NoteGridSkeleton />
      )}

      <ActionDock
        onCreateNote={() => setCreateOpen(true)}
        onVoiceNote={() => setVoiceOpen(true)}
        voiceActive={voiceOpen}
      />

      <CreateNoteSheet open={createOpen} onClose={() => setCreateOpen(false)} />

      <MenuSheet
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        viewMode={viewMode}
        profile={profile}
        noteCount={notes.length}
        categoryCount={categories.length}
        syncMode={syncMode}
        onSaveProfile={saveProfile}
        onSignOut={signOut}
        onSortWithAI={() => {
          void sortWithAI()
            .then((changed) => {
              flash(changed ? `AI re-filed ${changed} note${changed === 1 ? "" : "s"}` : "Everything is already sorted");
            })
            .catch((error: unknown) => {
              flash(error instanceof Error ? error.message : "AI sorting failed");
            })
            .finally(() => setMenuOpen(false));
        }}
        onToggleView={() => {
          setViewMode(viewMode === "grid" ? "list" : "grid");
          setMenuOpen(false);
        }}
        onManageCategories={() => {
          setMenuOpen(false);
          setCategoriesOpen(true);
        }}
      />

      <ManageCategories open={categoriesOpen} onClose={() => setCategoriesOpen(false)} />
      <VoiceModal
        open={voiceOpen}
        onClose={() => setVoiceOpen(false)}
        onCreated={(id) => router.push(`/notes?id=${id}`)}
      />


      {toast ? (
        <div
          role="status"
          className="fixed inset-x-0 bottom-28 z-40 mx-auto w-fit rounded-full border border-white/10 bg-[#1c1c1f]/95 px-4 py-2 text-[13px] font-medium text-white shadow-dock backdrop-blur"
        >
          {toast}
        </div>
      ) : null}
    </main>
  );
}
