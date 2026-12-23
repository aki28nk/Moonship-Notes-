"use client";

import { cn } from "@/lib/utils";

interface EqualizerProps {
  /** 0-1 levels per bar; when omitted the bars animate on their own. */
  levels?: number[];
  bars?: number;
  className?: string;
  barClassName?: string;
  color?: string;
}

/**
 * #25: voice equalizer. With `levels` it shows the real microphone level;
 * without, it plays a CSS bounce (used on the home dock while listening).
 */
export function Equalizer({ levels, bars = 5, className, barClassName, color }: EqualizerProps) {
  const values = levels ?? Array.from({ length: bars }, (_, index) => 0.3 + ((index * 7) % 5) / 8);
  return (
    <span
      aria-hidden
      className={cn("flex h-6 items-end justify-center gap-[3px]", className)}
    >
      {values.map((level, index) => (
        <span
          key={index}
          className={cn(
            "w-[3px] rounded-full bg-current transition-[height] duration-100",
            !levels && "eq-bar",
            barClassName,
          )}
          style={{
            height: `${Math.max(12, Math.min(1, level) * 100)}%`,
            animationDelay: `${index * 0.12}s`,
            backgroundColor: color,
          }}
        />
      ))}
    </span>
  );
}
