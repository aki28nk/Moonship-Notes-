"use client";

import { Loader2, Lock } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { createApiRepository } from "@/lib/api/repository";
import type { Block, Note } from "@/lib/types";

/** Public, read-only view of a note opened through a share link. */
function SharedNoteView() {
  const params = useSearchParams();
  const token = params.get("token");
  const [note, setNote] = useState<Note | null>(null);
  const [role, setRole] = useState("viewer");
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) {
      setStatus("error");
      setError("This link has no token.");
      return;
    }
    let cancelled = false;
    createApiRepository()
      .resolveShareLink(token)
      .then((result) => {
        if (cancelled) return;
        if (!result) {
          setStatus("error");
          setError("This share link is invalid or has expired.");
          return;
        }
        setNote(result.note);
        setRole(result.role);
        setStatus("ready");
      })
      .catch((cause) => {
        if (cancelled) return;
        setStatus("error");
        setError(cause instanceof Error ? cause.message : "Could not open this note.");
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  if (status === "loading") {
    return (
      <div className="grid min-h-dvh place-items-center bg-canvas text-chalk-muted">
        <Loader2 className="animate-spin" size={22} />
      </div>
    );
  }

  if (status === "error" || !note) {
    return (
      <div className="grid min-h-dvh place-items-center bg-canvas px-6 text-center text-chalk">
        <div>
          <Lock className="mx-auto mb-3 text-chalk-muted" size={26} />
          <h1 className="text-[20px] font-semibold">This note isn&apos;t available</h1>
          <p className="mt-1 text-[13px] text-chalk-muted">{error}</p>
        </div>
      </div>
    );
  }

  return (
    <main className="min-h-dvh bg-canvas px-4 py-8 text-chalk">
      <article className="mx-auto w-full max-w-xl rounded-[28px] bg-card-cream px-6 py-7 text-ink shadow-sheet">
        <header className="mb-5 flex items-start justify-between gap-3">
          <div className="min-w-0">
            {note.emoji_badge ? <p className="mb-1 text-[22px]">{note.emoji_badge}</p> : null}
            <h1 className="text-[28px] font-semibold leading-tight tracking-[-0.02em]">{note.title}</h1>
            <p className="mt-1 text-[11px] text-ink-soft">
              Shared with you · {role} access · read-only
            </p>
          </div>
        </header>
        <div className="flex flex-col gap-3">
          {note.content.map((block) => (
            <SharedBlock key={block.id} block={block} />
          ))}
        </div>
      </article>
    </main>
  );
}

function SharedBlock({ block }: { block: Block }) {
  if (block.kind === "checklist") {
    return (
      <ul className="flex flex-col gap-1.5">
        {block.items.map((item) => (
          <li key={item.id} className="flex items-start gap-2 text-[15px] leading-relaxed">
            <span className="mt-1 grid size-4 shrink-0 place-items-center rounded-[5px] border border-ink/30 text-[10px]">
              {item.done ? "✓" : ""}
            </span>
            <span className={item.done ? "text-ink-soft line-through" : ""}>{item.text}</span>
          </li>
        ))}
      </ul>
    );
  }
  if (block.kind === "image") {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={block.url} alt={block.alt ?? ""} className="max-h-80 w-full rounded-2xl object-cover" />;
  }
  if (block.kind === "drawing") {
    return (
      <svg viewBox="0 0 320 180" className="h-40 w-full rounded-2xl bg-white/50">
        {block.strokes.map((stroke) => (
          <polyline
            key={stroke.id}
            fill="none"
            stroke={stroke.color}
            strokeWidth={stroke.width}
            strokeLinecap="round"
            strokeLinejoin="round"
            points={stroke.points.map((point) => `${point.x},${point.y}`).join(" ")}
          />
        ))}
      </svg>
    );
  }
  if (block.kind === "divider") return <hr className="border-ink/10" />;
  if (block.kind === "page") return <hr className="my-6 border-dashed border-ink/15" />;
  if (block.kind === "reminder")
    return (
      <p className="my-2 rounded-xl border border-ink/10 bg-white/40 px-3 py-2 text-sm">
        ⏰ <strong>{block.text || "Reminder"}</strong> · {new Date(block.at).toLocaleString()}
      </p>
    );
  if (block.kind === "timer")
    return (
      <p className="my-2 rounded-xl border border-ink/10 bg-white/40 px-3 py-2 text-sm">
        ⏱️ <strong>{block.label || "Timer"}</strong> · {Math.round(block.duration / 60)} min
      </p>
    );
  return (
    <p
      className={
        block.kind === "heading"
          ? "text-[20px] font-semibold"
          : block.kind === "quote"
            ? "border-l-2 border-ink/20 pl-3 italic"
            : "text-[15px] leading-relaxed"
      }
    >
      {block.text || "\u00a0"}
    </p>
  );
}

export default function SharePage() {
  return (
    <Suspense
      fallback={
        <div className="grid min-h-dvh place-items-center bg-canvas text-chalk-muted">
          <Loader2 className="animate-spin" size={22} />
        </div>
      }
    >
      <SharedNoteView />
    </Suspense>
  );
}
