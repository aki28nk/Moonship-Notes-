"use client";

import { AnimatePresence, motion } from "framer-motion";
import { AlignJustify, Bell, Camera, Files, Heading, ListChecks, Minus, PenLine, Plus, Quote, Sparkles, Timer } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";

export type InsertKind = "heading" | "checklist" | "quote" | "divider" | "page" | "reminder" | "timer" | "summary";

interface InlineToolPillProps {
  onInsert: (kind: InsertKind) => void;
  onCamera: () => void;
  onDraw: () => void;
  onList: () => void;
  className?: string;
}

const OPTIONS: Array<{ kind: InsertKind; label: string; icon: typeof Heading }> = [
  { kind: "heading", label: "Heading", icon: Heading },
  { kind: "checklist", label: "Checklist", icon: ListChecks },
  { kind: "quote", label: "Quote", icon: Quote },
  { kind: "divider", label: "Divider", icon: Minus },
  { kind: "page", label: "New page", icon: Files },
  { kind: "reminder", label: "Reminder", icon: Bell },
  { kind: "timer", label: "Timer", icon: Timer },
  { kind: "summary", label: "AI Summarize", icon: Sparkles },
];

export function InlineToolPill({ onInsert, onCamera, onDraw, onList, className }: InlineToolPillProps) {
  const [open, setOpen] = useState(false);

  return (
    <div className={cn("relative flex justify-center", className)}>
      <AnimatePresence>
        {open ? (
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.96 }}
            transition={{ type: "spring", stiffness: 420, damping: 32 }}
            className="absolute bottom-full mb-2 w-56 overflow-hidden rounded-2xl border border-ink/10 bg-[#1c1c1f]/95 p-1.5 text-white shadow-dock backdrop-blur-xl"
          >
            {OPTIONS.map((option) => (
              <button
                key={option.kind}
                type="button"
                onClick={() => {
                  onInsert(option.kind);
                  setOpen(false);
                }}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-[13px] font-medium transition hover:bg-white/10 active:scale-[0.99]"
              >
                <option.icon size={15} className="text-white/70" />
                {option.label}
              </button>
            ))}
          </motion.div>
        ) : null}
      </AnimatePresence>

      <div className="flex items-center gap-1 rounded-full border border-ink/10 bg-toolbar p-1.5 shadow-dock backdrop-blur-[16px]">
        <button
          type="button"
          aria-label="Insert block"
          aria-expanded={open}
          onClick={() => setOpen((value) => !value)}
          className={cn(
            "grid size-10 place-items-center rounded-full bg-black text-white transition active:scale-95",
            open && "rotate-45",
          )}
        >
          <Plus size={20} strokeWidth={2.4} />
        </button>
        <button
          type="button"
          aria-label="Insert image"
          onClick={onCamera}
          className="grid size-10 place-items-center rounded-full text-ink/75 transition hover:bg-black/5 hover:text-ink active:scale-95"
        >
          <Camera size={18} />
        </button>
        <button
          type="button"
          aria-label="Draw"
          onClick={onDraw}
          className="grid size-10 place-items-center rounded-full text-ink/75 transition hover:bg-black/5 hover:text-ink active:scale-95"
        >
          <PenLine size={18} />
        </button>
        <button
          type="button"
          aria-label="Toggle list or checklist"
          onClick={onList}
          className="grid size-10 place-items-center rounded-full text-ink/75 transition hover:bg-black/5 hover:text-ink active:scale-95"
        >
          <AlignJustify size={18} />
        </button>
      </div>
    </div>
  );
}
