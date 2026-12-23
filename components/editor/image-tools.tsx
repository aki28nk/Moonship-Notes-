"use client";

import { Crop, Pause, Play, X, ChevronLeft, ChevronRight } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

/* ------------------------------------------------------------------ */
/* #19: slideshow - view every image in the note full-screen           */
/* ------------------------------------------------------------------ */

interface ImageSlideshowProps {
  images: Array<{ id: string; url: string; caption?: string }>;
  startIndex: number;
  onClose: () => void;
}

export function ImageSlideshow({ images, startIndex, onClose }: ImageSlideshowProps) {
  const [index, setIndex] = useState(startIndex);
  const [playing, setPlaying] = useState(false);
  const current = images[index];

  const next = useCallback(() => setIndex((i) => (i + 1) % images.length), [images.length]);
  const prev = useCallback(() => setIndex((i) => (i - 1 + images.length) % images.length), [images.length]);

  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(next, 3000);
    return () => window.clearInterval(timer);
  }, [playing, next]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
      if (event.key === "ArrowRight") next();
      if (event.key === "ArrowLeft") prev();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [next, prev, onClose]);

  if (!current) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Image slideshow"
      className="fixed inset-0 z-[70] flex flex-col bg-black/92 text-white backdrop-blur"
      onClick={onClose}
    >
      <div className="flex items-center justify-between px-4 pb-2 pt-[max(12px,env(safe-area-inset-top))]">
        <span className="text-xs font-semibold tabular-nums text-white/70">
          {index + 1} / {images.length}
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label={playing ? "Pause slideshow" : "Play slideshow"}
            onClick={(event) => {
              event.stopPropagation();
              setPlaying((p) => !p);
            }}
            className="grid size-10 place-items-center rounded-full text-white/80 transition hover:bg-white/10"
          >
            {playing ? <Pause size={17} /> : <Play size={17} />}
          </button>
          <button
            type="button"
            aria-label="Close slideshow"
            onClick={onClose}
            className="grid size-10 place-items-center rounded-full text-white/80 transition hover:bg-white/10"
          >
            <X size={19} />
          </button>
        </div>
      </div>

      <div className="relative flex min-h-0 flex-1 items-center justify-center px-3" onClick={(event) => event.stopPropagation()}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          key={current.id}
          src={current.url}
          alt={current.caption ?? ""}
          className="max-h-full max-w-full rounded-xl object-contain shadow-2xl"
          draggable={false}
        />
        {images.length > 1 ? (
          <>
            <button
              type="button"
              aria-label="Previous image"
              onClick={prev}
              className="absolute left-2 grid size-11 place-items-center rounded-full bg-black/40 text-white/85 backdrop-blur transition hover:bg-black/60"
            >
              <ChevronLeft size={22} />
            </button>
            <button
              type="button"
              aria-label="Next image"
              onClick={next}
              className="absolute right-2 grid size-11 place-items-center rounded-full bg-black/40 text-white/85 backdrop-blur transition hover:bg-black/60"
            >
              <ChevronRight size={22} />
            </button>
          </>
        ) : null}
      </div>

      <div className="px-4 pb-[max(16px,env(safe-area-inset-bottom))] pt-3 text-center" onClick={(event) => event.stopPropagation()}>
        {current.caption ? <p className="mb-2 text-sm text-white/75">{current.caption}</p> : null}
        <div className="mx-auto flex max-w-full items-center justify-center gap-1.5 overflow-x-auto no-scrollbar">
          {images.map((image, i) => (
            <button
              key={image.id}
              type="button"
              aria-label={`Show image ${i + 1}`}
              onClick={() => setIndex(i)}
              className={cn(
                "h-1.5 shrink-0 rounded-full transition-all",
                i === index ? "w-6 bg-white" : "w-1.5 bg-white/35 hover:bg-white/60",
              )}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* #20: crop an image right inside the note                             */
/* ------------------------------------------------------------------ */

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

type DragMode = "move" | "nw" | "ne" | "sw" | "se" | null;

interface ImageCropDialogProps {
  url: string;
  onCancel: () => void;
  onCrop: (dataUrl: string) => void;
}

export function ImageCropDialog({ url, onCancel, onCrop }: ImageCropDialogProps) {
  const imageRef = useRef<HTMLImageElement>(null);
  const [loaded, setLoaded] = useState(false);
  const [rect, setRect] = useState<Rect>({ x: 0, y: 0, w: 0, h: 0 });
  const [drag, setDrag] = useState<{ mode: DragMode; startX: number; startY: number; origin: Rect } | null>(null);

  // Seed the crop box to 80% of the displayed image once it loads.
  useEffect(() => {
    const img = imageRef.current;
    if (!img || !loaded) return;
    const box = img.getBoundingClientRect();
    const w = Math.round(box.width * 0.8);
    const h = Math.round(box.height * 0.8);
    setRect({ x: Math.round((box.width - w) / 2), y: Math.round((box.height - h) / 2), w, h });
  }, [loaded]);

  const onPointerMove = (event: React.PointerEvent) => {
    if (!drag) return;
    const img = imageRef.current;
    if (!img) return;
    const box = img.getBoundingClientRect();
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    const min = 32;
    const clampRect = (next: Rect): Rect => {
      let { x, y, w, h } = next;
      w = Math.max(min, Math.min(w, box.width));
      h = Math.max(min, Math.min(h, box.height));
      x = Math.max(0, Math.min(x, box.width - w));
      y = Math.max(0, Math.min(y, box.height - h));
      return { x, y, w, h };
    };
    const o = drag.origin;
    if (drag.mode === "move") {
      setRect(clampRect({ ...o, x: o.x + dx, y: o.y + dy }));
    } else {
      let { x, y, w, h } = o;
      if (drag.mode?.includes("w")) {
        x = Math.min(o.x + dx, o.x + o.w - min);
        w = o.x + o.w - x;
      }
      if (drag.mode?.includes("e")) w = Math.max(min, o.w + dx);
      if (drag.mode?.includes("n")) {
        y = Math.min(o.y + dy, o.y + o.h - min);
        h = o.y + o.h - y;
      }
      if (drag.mode?.includes("s")) h = Math.max(min, o.h + dy);
      setRect(clampRect({ x, y, w, h }));
    }
  };

  const startDrag = (mode: DragMode) => (event: React.PointerEvent) => {
    event.preventDefault();
    event.stopPropagation();
    (event.target as HTMLElement).setPointerCapture?.(event.pointerId);
    setDrag({ mode, startX: event.clientX, startY: event.clientY, origin: rect });
  };

  const applyCrop = () => {
    const img = imageRef.current;
    if (!img || rect.w < 4 || rect.h < 4) return;
    const box = img.getBoundingClientRect();
    const scale = img.naturalWidth / box.width;
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(rect.w * scale);
    canvas.height = Math.round(rect.h * scale);
    const context = canvas.getContext("2d");
    if (!context) return;
    context.drawImage(
      img,
      rect.x * scale,
      rect.y * scale,
      rect.w * scale,
      rect.h * scale,
      0,
      0,
      canvas.width,
      canvas.height,
    );
    onCrop(canvas.toDataURL("image/jpeg", 0.9));
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Crop image"
      className="fixed inset-0 z-[70] flex flex-col bg-black/92 text-white backdrop-blur"
    >
      <div className="flex items-center justify-between px-4 pb-2 pt-[max(12px,env(safe-area-inset-top))]">
        <span className="flex items-center gap-2 text-sm font-semibold">
          <Crop size={15} /> Crop image
        </span>
        <div className="flex items-center gap-2">
          <button type="button" onClick={onCancel} className="rounded-full px-3 py-1.5 text-xs font-medium text-white/70 transition hover:bg-white/10">
            Cancel
          </button>
          <button
            type="button"
            onClick={applyCrop}
            className="rounded-full bg-white px-4 py-1.5 text-xs font-bold text-black transition active:scale-95"
          >
            Apply
          </button>
        </div>
      </div>

      <div className="flex min-h-0 flex-1 items-center justify-center p-4">
        <div className="relative inline-block max-h-full max-w-full select-none touch-none overflow-hidden rounded-lg" onPointerMove={onPointerMove} onPointerUp={() => setDrag(null)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            ref={imageRef}
            src={url}
            alt=""
            onLoad={() => setLoaded(true)}
            className="block max-h-[70dvh] max-w-full object-contain"
            draggable={false}
          />
          {loaded ? (
            <>
              <div
                className="absolute border-2 border-white"
                style={{ left: rect.x, top: rect.y, width: rect.w, height: rect.h, boxShadow: "0 0 0 9999px rgba(0,0,0,0.5)" }}
                onPointerDown={startDrag("move")}
              >
                <div aria-hidden className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3">
                  {Array.from({ length: 9 }).map((_, i) => (
                    <span key={i} className="border border-white/25" />
                  ))}
                </div>
                {(["nw", "ne", "sw", "se"] as const).map((corner) => (
                  <span
                    key={corner}
                    role="button"
                    tabIndex={0}
                    aria-label={`Resize crop ${corner}`}
                    onPointerDown={startDrag(corner)}
                    className={cn(
                      "absolute size-5 rounded-full border-2 border-white bg-black/40",
                      corner === "nw" && "-left-2.5 -top-2.5 cursor-nwse-resize",
                      corner === "ne" && "-right-2.5 -top-2.5 cursor-nesw-resize",
                      corner === "sw" && "-left-2.5 -bottom-2.5 cursor-nesw-resize",
                      corner === "se" && "-right-2.5 -bottom-2.5 cursor-nwse-resize",
                    )}
                  />
                ))}
              </div>
            </>
          ) : null}
        </div>
      </div>
      <p className="px-4 pb-[max(16px,env(safe-area-inset-bottom))] text-center text-[11px] text-white/50">
        Drag the box to move it, corners to resize.
      </p>
    </div>
  );
}
