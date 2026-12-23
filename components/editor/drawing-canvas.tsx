"use client";

import { ArrowUpRight, Circle, Minus, Ruler, Square } from "lucide-react";
import { useRef, useState } from "react";
import type { BrushKind, ShapeKind, Stroke, StrokePoint } from "@/lib/types";
import { cn, uid } from "@/lib/utils";

const W = 320;
const H = 180;
const COLORS = ["#1A1A1A", "#E67550", "#B8E068", "#9EC5E5", "#F8D856"];

/** #40: brush tips change the stroke's opacity, width and cap. */
const BRUSHES: Array<{
  kind: BrushKind;
  label: string;
  opacity: number;
  widthScale: number;
  cap: "round" | "butt" | "square";
}> = [
  { kind: "pen", label: "Pen", opacity: 1, widthScale: 1, cap: "round" },
  { kind: "marker", label: "Marker", opacity: 0.82, widthScale: 2.2, cap: "round" },
  { kind: "pencil", label: "Pencil", opacity: 0.55, widthScale: 0.75, cap: "butt" },
  { kind: "highlighter", label: "Highlighter", opacity: 0.32, widthScale: 4.2, cap: "square" },
];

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

/** True when the device reported varying pressure for this stroke (#44). */
function hasPressure(points: StrokePoint[]): boolean {
  const values = points.map((point) => point.p ?? 0.5);
  const min = Math.min(...values);
  const max = Math.max(...values);
  return max - min > 0.08;
}

/** Render one stroke: a single smooth path, or per-segment paths whose width follows pressure. */
export function StrokeShape({ stroke }: { stroke: Stroke }) {
  const brush = BRUSHES.find((entry) => entry.kind === (stroke.brush ?? "pen")) ?? BRUSHES[0];
  const base = stroke.width * brush.widthScale;

  // #49: shapes and the ruler use the two stored points as corners.
  if (stroke.shape) {
    const a = stroke.points[0] ?? { x: 0, y: 0 };
    const b = stroke.points[stroke.points.length - 1] ?? a;
    const x = Math.min(a.x, b.x);
    const y = Math.min(a.y, b.y);
    const w = Math.abs(b.x - a.x);
    const h = Math.abs(b.y - a.y);
    const common = {
      fill: "none",
      stroke: stroke.color,
      strokeWidth: Math.max(1, stroke.width),
      strokeLinecap: "round" as const,
      strokeLinejoin: "round" as const,
    };
    if (stroke.shape === "line") {
      return <path d={`M ${a.x} ${a.y} L ${b.x} ${b.y}`} {...common} />;
    }
    if (stroke.shape === "arrow") {
      const angle = Math.atan2(b.y - a.y, b.x - a.x);
      const size = 7 + stroke.width * 2;
      const hx = b.x - Math.cos(angle) * size;
      const hy = b.y - Math.sin(angle) * size;
      const left = { x: hx + Math.cos(angle + Math.PI / 2) * size * 0.55, y: hy + Math.sin(angle + Math.PI / 2) * size * 0.55 };
      const right = { x: hx + Math.cos(angle - Math.PI / 2) * size * 0.55, y: hy + Math.sin(angle - Math.PI / 2) * size * 0.55 };
      return <path d={`M ${a.x} ${a.y} L ${b.x} ${b.y} M ${left.x} ${left.y} L ${b.x} ${b.y} L ${right.x} ${right.y}`} {...common} />;
    }
    if (stroke.shape === "rect") {
      return <rect x={x} y={y} width={w} height={h} rx={4} {...common} />;
    }
    if (stroke.shape === "ellipse") {
      return <ellipse cx={x + w / 2} cy={y + h / 2} rx={w / 2} ry={h / 2} {...common} />;
    }
    // Ruler: the line plus ticks and the measured length.
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    const angle = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
    const ticks = [];
    for (let t = 0; t <= length; t += 16) {
      const major = Math.round(t) % 64 === 0;
      ticks.push(
        <line
          key={t}
          x1={t}
          y1={major ? -7 : -4}
          x2={t}
          y2={0}
          stroke={stroke.color}
          strokeWidth={major ? 1.2 : 0.8}
        />,
      );
    }
    return (
      <g transform={`translate(${a.x} ${a.y}) rotate(${angle})`}>
        <line x1={0} y1={0} x2={length} y2={0} stroke={stroke.color} strokeWidth={Math.max(1, stroke.width * 0.6)} />
        {ticks}
        <text x={length / 2} y={-12} textAnchor="middle" fontSize={9} fontWeight={700} fill={stroke.color}>
          {Math.round(length)} px
        </text>
      </g>
    );
  }
  const common = {
    fill: "none",
    stroke: stroke.color,
    strokeOpacity: brush.opacity,
    strokeLinecap: brush.cap,
    strokeLinejoin: "round" as const,
  };

  if (!hasPressure(stroke.points)) {
    return <path d={strokePath(stroke.points)} strokeWidth={base} {...common} />;
  }

  // Pressure-sensitive: each segment gets its own width from the averaged pressure.
  const segments: Array<{ d: string; width: number }> = [];
  for (let index = 1; index < stroke.points.length; index += 1) {
    const a = stroke.points[index - 1];
    const b = stroke.points[index];
    const pressure = ((a.p ?? 0.5) + (b.p ?? 0.5)) / 2;
    segments.push({
      d: `M ${a.x} ${a.y} L ${b.x} ${b.y}`,
      width: Math.max(0.4, base * (0.35 + pressure * 1.3)),
    });
  }
  return (
    <>
      {segments.map((segment, index) => (
        <path key={index} d={segment.d} strokeWidth={segment.width} {...common} />
      ))}
    </>
  );
}

interface DrawingCanvasProps {
  strokes: Stroke[];
  onChange: (strokes: Stroke[]) => void;
  className?: string;
  /** Note page colour: the tools derive their theme from it (#41, #43). */
  themeColor?: string;
}

export function DrawingCanvas({ strokes, onChange, className, themeColor = "#F5EED8" }: DrawingCanvasProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const pointsRef = useRef<StrokePoint[]>([]);
  const [color, setColor] = useState(COLORS[0]);
  const [width, setWidth] = useState(2.5);
  const [brush, setBrush] = useState<BrushKind>("pen");
  const [shapeTool, setShapeTool] = useState<ShapeKind | null>(null);
  const [sizeOpen, setSizeOpen] = useState(false);
  const [current, setCurrent] = useState<StrokePoint[]>([]);
  const drawingRef = useRef(false);
  const shapeStartRef = useRef<StrokePoint | null>(null);
  const sizeBarRef = useRef<HTMLDivElement>(null);

  const toPoint = (event: React.PointerEvent<SVGSVGElement>): StrokePoint => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    const point: StrokePoint = {
      x: ((event.clientX - rect.left) / rect.width) * W,
      y: ((event.clientY - rect.top) / rect.height) * H,
    };
    // #44: styluses report pressure; keep it with the point.
    if (event.pointerType === "pen" && event.pressure > 0) point.p = event.pressure;
    return point;
  };

  const start = (event: React.PointerEvent<SVGSVGElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    drawingRef.current = true;
    const point = toPoint(event);
    shapeStartRef.current = shapeTool ? point : null;
    pointsRef.current = [point];
    setCurrent(pointsRef.current);
  };

  const move = (event: React.PointerEvent<SVGSVGElement>) => {
    if (!drawingRef.current) return;
    const point = toPoint(event);
    const previous = pointsRef.current;
    const last = previous[previous.length - 1];
    if (last && Math.hypot(point.x - last.x, point.y - last.y) < 1.4) return;
    pointsRef.current = [...previous, point];
    setCurrent(pointsRef.current);
  };

  const end = () => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    const points = pointsRef.current;
    pointsRef.current = [];
    setCurrent([]);
    if (shapeTool) {
      const startPoint = shapeStartRef.current;
      const endPoint = points[points.length - 1];
      shapeStartRef.current = null;
      if (startPoint && endPoint && Math.hypot(endPoint.x - startPoint.x, endPoint.y - startPoint.y) > 4) {
        onChange([...strokes, { id: uid("stroke"), color, width, brush, shape: shapeTool, points: [startPoint, endPoint] }]);
      }
      return;
    }
    if (points.length > 1) {
      onChange([...strokes, { id: uid("stroke"), color, width, brush, points }]);
    }
  };

  const preview: Stroke = {
    id: "current",
    color,
    width,
    brush,
    points: shapeTool && shapeStartRef.current ? [shapeStartRef.current, current[current.length - 1] ?? shapeStartRef.current] : current,
    shape: shapeTool ?? undefined,
  };

  // #41: the size knob slides along a blurred bar; 0.5 - 12 px.
  const setSizeFromEvent = (event: React.PointerEvent) => {
    const rect = sizeBarRef.current?.getBoundingClientRect();
    if (!rect) return;
    const ratio = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
    setWidth(Math.round((0.5 + ratio * 11.5) * 10) / 10);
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
            <StrokeShape key={stroke.id} stroke={stroke} />
          ))}
          {current.length > 0 ? <StrokeShape stroke={preview} /> : null}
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
        {BRUSHES.map((option) => (
          <button
            key={option.kind}
            type="button"
            aria-label={`${option.label} brush`}
            aria-pressed={brush === option.kind}
            title={option.label}
            onClick={() => setBrush(option.kind)}
            className={cn(
              "grid size-6 place-items-center rounded-full transition",
              brush === option.kind ? "bg-ink text-card-cream" : "bg-white/50 text-ink",
            )}
          >
            <span
              className="rounded-full bg-current"
              style={{
                width: 4 + option.widthScale * 1.6,
                height: 4 + option.widthScale * 1.6,
                opacity: option.opacity,
                borderRadius: option.cap === "square" ? 2 : 999,
              }}
            />
          </button>
        ))}
        <span className="mx-1 h-5 w-px bg-ink/15" />
        {([
          { kind: "line" as const, label: "Straight line", icon: Minus },
          { kind: "arrow" as const, label: "Arrow", icon: ArrowUpRight },
          { kind: "rect" as const, label: "Rectangle", icon: Square },
          { kind: "ellipse" as const, label: "Ellipse", icon: Circle },
          { kind: "ruler" as const, label: "Ruler", icon: Ruler },
        ]).map((option) => (
          <button
            key={option.kind}
            type="button"
            aria-label={option.label}
            aria-pressed={shapeTool === option.kind}
            title={option.label}
            onClick={() => setShapeTool(shapeTool === option.kind ? null : option.kind)}
            className={cn(
              "grid size-6 place-items-center rounded-full transition",
              shapeTool === option.kind ? "bg-ink text-card-cream" : "bg-white/50 text-ink",
            )}
          >
            <option.icon size={13} />
          </button>
        ))}
        <span className="mx-1 h-5 w-px bg-ink/15" />
        <div className="relative">
          <button
            type="button"
            aria-label={`Brush size ${width} px`}
            aria-expanded={sizeOpen}
            onClick={() => setSizeOpen((open) => !open)}
            className={cn(
              "grid size-6 place-items-center rounded-full transition",
              sizeOpen ? "bg-ink text-card-cream" : "bg-white/50 text-ink",
            )}
          >
            <span className="grid place-items-center rounded-full border border-current" style={{ width: 6 + width * 1.4, height: 6 + width * 1.4 }}>
              <span className="size-1 rounded-full bg-current" />
            </span>
          </button>
          {sizeOpen ? (
            <div
              className="pop-in absolute bottom-8 left-1/2 z-20 w-60 -translate-x-1/2 rounded-2xl border border-ink/15 p-3 shadow-card backdrop-blur-md"
              style={{ backgroundColor: `color-mix(in srgb, ${themeColor} 78%, white)` }}
            >
              <div className="flex items-baseline justify-between text-[10px] font-semibold uppercase tracking-[0.09em] text-ink-soft">
                <span>Brush size</span>
                <span className="text-[11px] tabular-nums text-ink">{width.toFixed(1)} px</span>
              </div>
              <div
                ref={sizeBarRef}
                role="slider"
                aria-label="Brush size"
                aria-valuemin={0.5}
                aria-valuemax={12}
                aria-valuenow={width}
                tabIndex={0}
                onPointerDown={(event) => {
                  event.currentTarget.setPointerCapture(event.pointerId);
                  setSizeFromEvent(event);
                }}
                onPointerMove={(event) => {
                  if (event.buttons > 0 || event.pointerType === "touch") setSizeFromEvent(event);
                }}
                className="relative mt-2 h-9 cursor-pointer touch-none overflow-hidden rounded-full border border-ink/10"
                style={{ backgroundColor: `color-mix(in srgb, ${themeColor} 55%, #1a1a1a 12%)` }}
              >
                <div
                  aria-hidden
                  className="absolute inset-y-2 left-2 right-2 rounded-full opacity-60"
                  style={{ background: "linear-gradient(90deg, rgba(255,255,255,0.75), rgba(26,26,26,0.35))" }}
                />
                {/* 3D scrolling knob */}
                <span
                  aria-hidden
                  className="absolute top-1/2 size-8 -translate-x-1/2 -translate-y-1/2 rounded-full border border-black/25"
                  style={{
                    left: `calc(0.5rem + ${(width - 0.5) / 11.5} * (100% - 1rem))`,
                    background: `radial-gradient(circle at 32% 28%, #ffffff, color-mix(in srgb, ${themeColor} 65%, #8b8574) 55%, #5d5747)`,
                    boxShadow: "0 3px 8px rgba(0,0,0,0.35), inset 0 -2px 4px rgba(0,0,0,0.25), inset 0 2px 3px rgba(255,255,255,0.65)",
                  }}
                />
              </div>
              <div className="mt-2 flex justify-center gap-1.5">
                {[1, 2.5, 5, 8].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setWidth(preset)}
                    className={cn(
                      "rounded-full px-2.5 py-0.5 text-[10px] font-semibold tabular-nums transition",
                      width === preset ? "bg-ink text-card-cream" : "bg-ink/10 text-ink-soft hover:bg-ink/15",
                    )}
                  >
                    {preset}px
                  </button>
                ))}
              </div>
            </div>
          ) : null}
        </div>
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
