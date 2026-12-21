"use client";

import { Clipboard, Copy, Scissors } from "lucide-react";

interface SelectionToolbarProps {
  rect: { top: number; left: number; width: number; height: number };
  onCut: () => void;
  onCopy: () => void;
  onDuplicate: () => void;
}

export function SelectionToolbar({ rect, onCut, onCopy, onDuplicate }: SelectionToolbarProps) {
  const width = typeof window === "undefined" ? 1024 : window.innerWidth;
  const center = Math.min(Math.max(rect.left + rect.width / 2, 96), Math.max(width - 96, 96));
  const top = Math.max(rect.top - 56, 64);

  const actions = [
    { label: "Cut", icon: Scissors, onClick: onCut },
    { label: "Copy", icon: Copy, onClick: onCopy },
    { label: "Duplicate", icon: Clipboard, onClick: onDuplicate },
  ];

  return (
    <div
      role="toolbar"
      aria-label="Selection actions"
      style={{ top, left: center, transform: "translateX(-50%)" }}
      className="fixed z-40 flex items-center gap-1 rounded-full border border-ink/10 bg-toolbar p-1.5 shadow-dock backdrop-blur-[16px]"
    >
      {actions.map((action) => (
        <button
          key={action.label}
          type="button"
          aria-label={action.label}
          onClick={action.onClick}
          className="grid size-9 place-items-center rounded-full text-ink/80 transition hover:bg-black/10 hover:text-ink active:scale-90"
        >
          <action.icon size={16} />
        </button>
      ))}
    </div>
  );
}
