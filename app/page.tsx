"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ActionDock } from "@/components/dashboard/action-dock";
import { DashboardHeader } from "@/components/dashboard/dashboard-header";
import { FilterBar } from "@/components/dashboard/filter-bar";
import { ManageCategories } from "@/components/dashboard/manage-categories";
import { MenuSheet } from "@/components/dashboard/menu-sheet";
import { NoteGrid, NoteGridSkeleton } from "@/components/dashboard/note-grid";
import { VoiceModal } from "@/components/dashboard/voice-modal";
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
    filterCounts,
    createNote,
    sortWithAI,
    syncMode,
  } = useNotes();
  const [menuOpen, setMenuOpen] = useState(false);
  const [categoriesOpen, setCategoriesOpen] = useState(false);
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const flash = (message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(null), 2200);
  };

  const visible = notesForFilter(activeFilter);

  return (
    <main className="dot-grid relative mx-auto min-h-dvh w-full max-w-3xl">
      <DashboardHeader onOpenMenu={() => setMenuOpen(true)} />
      <FilterBar
        categories={categories}
        activeFilter={activeFilter}
        counts={filterCounts()}
        onSelect={setActiveFilter}
      />

      {hydrated ? <NoteGrid notes={visible} viewMode={viewMode} /> : <NoteGridSkeleton />}

      <ActionDock
        onCreateNote={() => {
          const note = createNote();
          router.push(`/notes?id=${note.id}`);
        }}
        onVoiceNote={() => setVoiceOpen(true)}
      />

      <MenuSheet
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        viewMode={viewMode}
        profile={profile}
        noteCount={notes.length}
        categoryCount={categories.length}
        syncMode={syncMode}
        onSortWithAI={() => {
          const changed = sortWithAI();
          setMenuOpen(false);
          flash(changed ? `AI re-filed ${changed} note${changed === 1 ? "" : "s"}` : "Everything is already sorted");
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
