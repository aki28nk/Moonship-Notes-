"use client";

import { AlignCenter, AlignJustify, AlignLeft } from "lucide-react";
import type { BlockAlign, BlockFont } from "@/lib/types";
import { cn } from "@/lib/utils";

interface FormatBarProps {
  font: BlockFont | undefined;
  align: BlockAlign | undefined;
  size: 14 | 16 | 18 | undefined;
  highlighted: boolean;
  onCycleFont: () => void;
  onCycleAlign: () => void;
  onSize: (size: 14 | 16 | 18) => void;
  onToggleHighlight: () => void;
}

const SIZE_CHOICES: Array<14 | 16 | 18> = [14, 16, 18];

export function FormatBar({
  font,
  align,
  size,
  highlighted,
  onCycleFont,
  onCycleAlign,
  onSize,
  onToggleHighlight,
}: FormatBarProps) {
  const AlignIcon = align === "center" ? AlignCenter : align === "justify" ? AlignJustify : AlignLeft;
  const fontLabel = font === "serif" ? "Serif" : font === "mono" ? "Mono" : "Sans";

  return (
    <div className="fixed inset-x-0 bottom-0 z-30 mx-auto w-full max-w-3xl rounded-t-[24px] bg-keyboard pb-[max(10px,env(safe-area-inset-bottom))] shadow-sheet">
      <div className="mx-auto mb-1.5 mt-2 h-1 w-9 rounded-full bg-white/15" />
      <div className="flex items-center justify-between gap-2 px-4 pb-2">
        <button
          type="button"
          onClick={onCycleFont}
          aria-label={`Font: ${fontLabel}. Tap to change`}
          className="grid h-10 min-w-10 place-items-center rounded-full px-2 text-white transition hover:bg-white/10 active:scale-95"
        >
          <span
            className="text-[17px] font-semibold leading-none"
            style={{
              fontFamily:
                font === "serif" ? "ui-serif, Georgia, serif" : font === "mono" ? "ui-monospace, Menlo, monospace" : undefined,
            }}
          >
            Aa
          </span>
        </button>

        <button
          type="button"
          onClick={onToggleHighlight}
          aria-label={highlighted ? "Remove highlight" : "Highlight selection"}
          aria-pressed={highlighted}
          className="grid size-10 place-items-center rounded-full transition active:scale-95 hover:bg-white/10"
        >
          <span
            className={cn(
              "size-[18px] rounded-full border transition",
              highlighted
                ? "border-highlight bg-highlight ring-2 ring-highlight/50"
                : "border-white/40 bg-white/10",
            )}
          />
        </button>

        <button
          type="button"
          onClick={onCycleAlign}
          aria-label={`Alignment: ${align ?? "left"}. Tap to change`}
          className="grid size-10 place-items-center rounded-full text-white transition hover:bg-white/10 active:scale-95"
        >
          <AlignIcon size={18} />
        </button>

        <div className="flex items-center gap-1 rounded-full bg-white/5 p-1">
          {SIZE_CHOICES.map((choice) => (
            <button
              key={choice}
              type="button"
              onClick={() => onSize(choice)}
              aria-pressed={(size ?? 16) === choice}
              className={cn(
                "grid h-8 min-w-8 place-items-center rounded-full px-1 text-[12px] font-semibold tabular-nums transition",
                (size ?? 16) === choice ? "bg-white text-black" : "text-white/60 hover:text-white",
              )}
            >
              {choice}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
