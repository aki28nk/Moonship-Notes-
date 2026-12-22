"use client";

import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Check, FolderOpen, Mic, Search, Sparkles } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

const INTRO_STORAGE_KEY = "moonship:intro-v1";

/**
 * Matrix-style falling code behind the intro (#32). Faint by design: the
 * copy stays readable, and reduced-motion users get a static frame.
 */
function MatrixRain() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const chars = "アイウエオカキクケコサシスセソタチツテトナニヌネノ0123456789M◐◑";
    const fontSize = 14;
    let width = 0;
    let height = 0;
    let drops: number[] = [];

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drops = Array.from({ length: Math.ceil(width / fontSize) }, () => Math.random() * -height);
    };
    resize();
    window.addEventListener("resize", resize);

    const paintColumn = (x: number, y: number) => {
      ctx.font = `${fontSize}px ui-monospace, monospace`;
      ctx.fillStyle = Math.random() > 0.9 ? "rgba(253,224,71,0.8)" : "rgba(245,238,216,0.55)";
      ctx.fillText(chars[Math.floor(Math.random() * chars.length)], x, y);
    };

    let raf = 0;
    const draw = () => {
      ctx.fillStyle = "rgba(10,10,10,0.14)";
      ctx.fillRect(0, 0, width, height);
      drops.forEach((y, i) => {
        paintColumn(i * fontSize, y);
        drops[i] = y > height && Math.random() > 0.975 ? 0 : y + fontSize * 0.9;
      });
      raf = window.requestAnimationFrame(draw);
    };

    if (reduce) {
      ctx.fillStyle = "#0A0A0A";
      ctx.fillRect(0, 0, width, height);
      drops.forEach((_, i) => {
        for (let y = 0; y < height; y += fontSize * 2) paintColumn(i * fontSize, y);
      });
    } else {
      raf = window.requestAnimationFrame(draw);
    }

    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return <canvas ref={ref} aria-hidden className="pointer-events-none absolute inset-0 size-full opacity-45" />;
}

const SLIDES = [
  {
    icon: Sparkles,
    title: "hello",
    body: "Welcome to Moonship - a calm place for everything you want to remember. Notes, checklists, collections and voice, one app, no clutter.",
  },
  {
    icon: Mic,
    title: "Capture it your way",
    body: "Type it, tick it off, drop in an image, or speak and let the note write itself. Every note can change shape later.",
  },
  {
    icon: FolderOpen,
    title: "Everything in orbit",
    body: "Group notes into collections and categories, pin what matters, and find anything again with search.",
  },
  {
    icon: Search,
    title: "Ready when you are",
    body: "Your notes live on this device first - fast, private, and there when you open it. Let's write something.",
  },
];

export default function WelcomePage() {
  const router = useRouter();
  const [index, setIndex] = useState(0);
  const slide = SLIDES[index];
  const last = index === SLIDES.length - 1;
  const Icon = slide.icon;

  const finish = () => {
    try {
      window.localStorage.setItem(INTRO_STORAGE_KEY, "1");
    } catch {
      // Private mode / storage disabled: the intro reappears next launch.
    }
    router.push("/");
  };

  return (
    <main className="dot-grid relative grid min-h-dvh place-items-center overflow-hidden bg-canvas px-6 text-chalk">
      <MatrixRain />
      <div className="relative z-10 w-full max-w-sm">
        <div className="mb-8 flex items-center justify-between">
          <span className="text-[13px] font-semibold uppercase tracking-[0.16em] text-muted">
            Moonship Notes
          </span>
          <button
            type="button"
            onClick={finish}
            className="rounded-full px-3 py-1.5 text-[12px] font-medium text-muted transition hover:bg-white/5 hover:text-white"
          >
            Skip
          </button>
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={index}
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -24 }}
            transition={{ type: "spring", stiffness: 380, damping: 34 }}
          >
            <span className="grid size-16 place-items-center rounded-3xl border border-white/10 bg-white/5 text-white">
              <Icon size={28} />
            </span>
            <h1
              className={
                index === 0
                  ? "mt-6 font-serif text-[64px] italic leading-[1] tracking-[-0.03em]"
                  : "mt-6 text-[32px] font-semibold leading-[1.1] tracking-tight"
              }
            >
              {slide.title}
            </h1>
            <p className="mt-3 text-[15px] leading-relaxed text-muted">{slide.body}</p>
          </motion.div>
        </AnimatePresence>

        <div className="mt-10 flex items-center justify-between">
          <div className="flex gap-1.5" aria-hidden>
            {SLIDES.map((_, dot) => (
              <span
                key={dot}
                className={
                  dot === index
                    ? "h-1.5 w-6 rounded-full bg-white transition-all"
                    : "h-1.5 w-1.5 rounded-full bg-white/25 transition-all"
                }
              />
            ))}
          </div>
          <button
            type="button"
            onClick={() => (last ? finish() : setIndex(index + 1))}
            className="flex items-center gap-2 rounded-full bg-white px-5 py-3 text-[14px] font-semibold text-black transition active:scale-95"
          >
            {last ? (
              <>
                Start writing <Check size={16} strokeWidth={3} />
              </>
            ) : (
              <>
                Next <ArrowRight size={16} strokeWidth={2.6} />
              </>
            )}
          </button>
        </div>
      </div>
    </main>
  );
}
