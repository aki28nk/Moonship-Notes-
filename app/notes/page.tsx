"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { CollectionView } from "@/components/editor/collection-view";
import { EditorScreen } from "@/components/editor/editor-screen";
import { useNotes } from "@/lib/store";

function RouteSkeleton() {
  return (
    <main className="min-h-dvh bg-card-cream p-5">
      <div className="mx-auto max-w-3xl">
        <div className="skeleton mb-6 h-11 w-11 rounded-full" />
        <div className="skeleton mb-3 h-10 w-2/3 rounded-2xl" />
        <div className="skeleton mb-2 h-4 w-full rounded-lg" />
        <div className="skeleton mb-2 h-4 w-5/6 rounded-lg" />
        <div className="skeleton h-4 w-3/4 rounded-lg" />
      </div>
    </main>
  );
}

/**
 * Note route. Uses a query param (`/notes?id=...`) instead of a dynamic
 * segment so the app can be statically exported and bundled inside the APK.
 */
function NoteRoute() {
  const params = useSearchParams();
  const router = useRouter();
  const { hydrated, getNoteIncludingDeleted } = useNotes();
  const id = params.get("id");

  if (!hydrated) return <RouteSkeleton />;

  // Include soft-deleted notes: the editor stays mounted and shows the 410
  // dialog instead of unmounting to "This note drifted away".
  const note = id ? getNoteIncludingDeleted(id) : undefined;

  if (!note) {
    return (
      <main className="grid min-h-dvh place-items-center bg-card-cream px-6 text-center text-ink">
        <div>
          <p className="text-5xl" aria-hidden>
            🫥
          </p>
          <h1 className="mt-3 text-2xl font-semibold">This note drifted away</h1>
          <p className="mt-1 text-sm text-ink-soft">It may have been deleted on this device.</p>
          <button
            type="button"
            onClick={() => router.push("/")}
            className="mt-5 rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-card-cream"
          >
            Back to notes
          </button>
        </div>
      </main>
    );
  }

  if (note.note_type === "collection") return <CollectionView note={note} />;

  return <EditorScreen note={note} />;
}

export default function NotePage() {
  return (
    <Suspense fallback={<RouteSkeleton />}>
      <NoteRoute />
    </Suspense>
  );
}
