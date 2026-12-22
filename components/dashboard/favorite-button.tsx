"use client";

import { Heart } from "lucide-react";
import { commitHaptic } from "@/lib/native/haptics";
import { useNotes } from "@/lib/store";
import { cn } from "@/lib/utils";

interface FavoriteButtonProps {
  noteId: string;
  favorite: boolean;
  className?: string;
}

export function FavoriteButton({ noteId, favorite, className }: FavoriteButtonProps) {
  const { toggleFavorite } = useNotes();
  return (
    <button
      type="button"
      aria-pressed={favorite}
      aria-label={favorite ? "Remove from favorites" : "Add to favorites"}
      onClick={(event) => {
        event.stopPropagation();
        event.preventDefault();
        void commitHaptic();
        toggleFavorite(noteId);
      }}
      className={cn(
        "grid size-8 shrink-0 place-items-center rounded-full border border-ink/20 bg-white/20 text-ink transition active:scale-90",
        className,
      )}
    >
      <Heart size={15} strokeWidth={2.2} fill={favorite ? "currentColor" : "none"} />
    </button>
  );
}
