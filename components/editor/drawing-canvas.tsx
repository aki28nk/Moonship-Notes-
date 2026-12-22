"use client";

import { useRef, useState } from "react";
import type { Stroke, StrokePoint } from "@/lib/types";
import { cn, uid } from "@/lib/utils";

const W = 320;
const H = 180;
const COLORS = ["#1A1A1A", "#E67550", "#B8E068", "#9EC5E5", "#F8D856"];

/** Smooth a polyline with quadratic curves through the midpoints of each segment. */
export function strokePath(points: StrokePoint[]): string {
  if (points.length === 0) return "";
  if (points.length === 1) {
    return `M ${points[0].x} ${points[0].y} l 0.1 0.1`;
  }
  let d = `M ${points[0].x} ${points[0].y}`;
  for (let index = 1; index < points.length - 1; index += 1) {
    const current = points[index];
    const next = points[index + 1];
    const midX = (current.x + next.x) / 2;
    const midY = (current.y + next.y) / 2;
    d += ` Q ${current.x} ${current.y} ${midX} ${midY}`;
  }
  const last = points[points.length - 1];
  return `${d} L ${last.x} ${last.y}`;
}

interface DrawingCanvasProps {
  strokes: Stroke[];
  onChange: (strokes: Stroke[]) => void;
  className?: string;
}

export function DrawingCanvas({ strokes, onChange, className }: DrawingCanvasProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const pointsRef = useRef<StrokePoint[]>([]);
  const [color, setColor] = useState(COLORS[0]);
  const [width, setWidth] = useState(2.5);
  const [current, setCurrent] = useState<StrokePoint[]>([]);
  const drawingRef = useRef(false);

  const toPoint = (event: React.PointerEvent<SVGSVGElement>): StrokePoint => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return {
      x: ((event.clientX - rect.left) / rect.width) * W,
      y: ((event.clientY - rect.top) / rect.height) * H,
    };
  };

  const start = (event: React.PointerEvent<SVGSVGElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    drawingRef.current = true;
    pointsRef.current = [toPoint(event)];
    setCurrent(pointsRef.current);
  };

  const move = (event: React.PointerEvent<SVGSVGElement>) => {
    if (!drawingRef.current) return;
    const point = toPoint(event);
    const previous = pointsRef.current;
    const last = previous[previous.length - 1];
    if (last && Math.hypot(point.x - last.x, point.y - last.y) < 2) return;
    pointsRef.current = [...previous, point];
    setCurrent(pointsRef.current);
  };

  const end = () => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    const points = pointsRef.current;
    pointsRef.current = [];
    setCurrent([]);
    if (points.length > 1) {
      onChange([...strokes, { id: uid("stroke"), color, width, points }]);
    }
  };

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <div className="relative overflow-hidden rounded-2xl border border-ink/15 bg-white/45">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${W} ${H}`}
          className="h-auto w-full touch-none select-none"
          role="img"
          aria-label="Freehand drawing canvas"
          onPointerDown={start}
          onPointerMove={move}
          onPointerUp={end}
          onPointerLeave={end}
          onPointerCancel={end}
        >
          {strokes.map((stroke) => (
            <path
              key={stroke.id}
              d={strokePath(stroke.points)}
              fill="none"
              stroke={stroke.color}
              strokeWidth={stroke.width}
              strokeLinecap="round"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          ))}
          {current.length > 0 ? (
            <path
              d={strokePath(current)}
              fill="none"
              stroke={color}
              strokeWidth={width}
              strokeLinecap="round"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          ) : null}
        </svg>
        {strokes.length === 0 && current.length === 0 ? (
          <p className="pointer-events-none absolute inset-0 grid place-items-center text-[13px] text-ink-soft">
            Sketch here - arrows, diagrams, anything.
          </p>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {COLORS.map((swatch) => (
          <button
            key={swatch}
            type="button"
            aria-label={`Pen colour ${swatch}`}
            aria-pressed={color === swatch}
            onClick={() => setColor(swatch)}
            className={cn(
              "size-6 rounded-full border transition",
              color === swatch ? "border-ink ring-2 ring-ink/25" : "border-black/10",
            )}
            style={{ backgroundColor: swatch }}
          />
        ))}
        <span className="mx-1 h-5 w-px bg-ink/15" />
        {[
          { value: 1.5, label: "Thin" },
          { value: 2.5, label: "Medium" },
          { value: 4.5, label: "Bold" },
        ].map((option) => (
          <button
            key={option.value}
            type="button"
            aria-label={`${option.label} pen`}
            aria-pressed={width === option.value}
            onClick={() => setWidth(option.value)}
            className={cn(
              "grid size-6 place-items-center rounded-full transition",
              width === option.value ? "bg-ink text-card-cream" : "bg-white/50 text-ink",
            )}
          >
            <span className="rounded-full bg-current" style={{ width: option.value + 2, height: option.value + 2 }} />
          </button>
        ))}
        <span className="mx-1 h-5 w-px bg-ink/15" />
        <button
          type="button"
          onClick={() => onChange(strokes.slice(0, -1))}
          disabled={strokes.length === 0}
          className="rounded-full bg-white/50 px-2.5 py-1 text-[11px] font-semibold text-ink transition disabled:opacity-35"
        >
          Undo
        </button>
        <button
          type="button"
          onClick={() => onChange([])}
          disabled={strokes.length === 0}
          className="rounded-full bg-white/50 px-2.5 py-1 text-[11px] font-semibold text-ink transition disabled:opacity-35"
        >
          Clear
        </button>
      </div>
    </div>
  );
}
