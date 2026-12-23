"use client";

import { useCallback, useRef, useState } from "react";
import { cn } from "@/lib/utils";

/** HSL (h 0-360, s/l 0-100) -> #RRGGBB. */
export function hslToHex(h: number, s: number, l: number): string {
  const sat = s / 100;
  const light = l / 100;
  const k = (n: number) => (n + h / 30) % 12;
  const a = sat * Math.min(light, 1 - light);
  const f = (n: number) =>
    Math.round(255 * (light - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)))));
  const to = (v: number) => v.toString(16).padStart(2, "0");
  return `#${to(f(0))}${to(f(8))}${to(f(4))}`.toUpperCase();
}

interface ColorWheelProps {
  value: string;
  onPick: (hex: string) => void;
  onChange?: (hex: string) => void;
  size?: number;
}

/**
 * Hue/saturation wheel with a lightness slider. Drag on the wheel to pick a
 * hue and saturation; the slider lightens or darkens it. #39
 */
export function ColorWheel({ value, onPick, onChange, size = 148 }: ColorWheelProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [hsl, setHsl] = useState({ h: 40, s: 70, l: 70 });
  const hex = hslToHex(hsl.h, hsl.s, hsl.l);

  const update = useCallback(
    (next: { h: number; s: number; l: number }) => {
      setHsl(next);
      onChange?.(hslToHex(next.h, next.s, next.l));
    },
    [onChange],
  );

  const handlePointer = useCallback(
    (event: React.PointerEvent) => {
      const el = ref.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dx = event.clientX - cx;
      const dy = event.clientY - cy;
      const radius = rect.width / 2;
      const distance = Math.min(Math.hypot(dx, dy), radius);
      const hue = ((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360;
      update({ ...hsl, h: hue, s: Math.round((distance / radius) * 100) });
    },
    [hsl, update],
  );

  const angle = (hsl.h * Math.PI) / 180;
  const knobDistance = (hsl.s / 100) * (size / 2 - 10);

  return (
    <div className="flex flex-col items-center gap-3">
      <div
        ref={ref}
        role="slider"
        aria-label="Colour wheel"
        aria-valuenow={hsl.h}
        aria-valuemin={0}
        aria-valuemax={360}
        tabIndex={0}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          handlePointer(event);
        }}
        onPointerMove={(event) => {
          if (event.buttons > 0 || event.pointerType === "touch") handlePointer(event);
        }}
        className="relative touch-none rounded-full border border-ink/15 shadow-inner"
        style={{
          width: size,
          height: size,
          background:
            "radial-gradient(circle closest-side, #fff, transparent), conic-gradient(from 90deg, #f00, #ff0, #0f0, #0ff, #00f, #f0f, #f00)",
        }}
      >
        <span
          aria-hidden
          className="pointer-events-none absolute size-5 rounded-full border-2 border-white shadow-[0_1px_6px_rgba(0,0,0,0.45)]"
          style={{
            left: size / 2 + Math.cos(angle) * knobDistance - 10,
            top: size / 2 + Math.sin(angle) * knobDistance - 10,
            backgroundColor: hslToHex(hsl.h, hsl.s, 50),
          }}
        />
      </div>

      <label className="flex w-full items-center gap-2 text-[11px] font-medium text-ink-soft">
        <span className="w-8 shrink-0 uppercase tracking-[0.08em]">Light</span>
        <input
          type="range"
          min={10}
          max={95}
          value={hsl.l}
          aria-label="Lightness"
          onChange={(event) => update({ ...hsl, l: Number(event.target.value) })}
          className="h-1.5 min-w-0 flex-1 accent-ink"
        />
        <span className="w-8 shrink-0 text-right tabular-nums">{hsl.l}%</span>
      </label>

      <div className="flex w-full items-center justify-between gap-2">
        <span className="flex items-center gap-2">
          <span
            aria-hidden
            className="size-6 rounded-full border border-ink/20"
            style={{ backgroundColor: hex }}
          />
          <span className="text-[11px] font-semibold tabular-nums text-ink-soft">{hex}</span>
        </span>
        <button
          type="button"
          onClick={() => onPick(hex)}
          className={cn(
            "rounded-full bg-ink px-3.5 py-1.5 text-[11px] font-semibold text-card-cream transition active:scale-95",
          )}
        >
          Use colour
        </button>
      </div>
    </div>
  );
}
