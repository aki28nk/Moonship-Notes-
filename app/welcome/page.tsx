"use client";

import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Check, FolderOpen, Mic, Search, Sparkles } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

const INTRO_STORAGE_KEY = "moonship:intro-v1";

const SLIDES = [
  {
    icon: Sparkles,
    title: "Welcome to Moonship",
    body: "A calm place for everything you want to remember. Notes, checklists, collections and voice - one app, no clutter.",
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
    <main className="dot-grid grid min-h-dvh place-items-center bg-canvas px-6 text-chalk">
      <div className="w-full max-w-sm">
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
            <h1 className="mt-6 text-[32px] font-semibold leading-[1.1] tracking-tight">{slide.title}</h1>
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
