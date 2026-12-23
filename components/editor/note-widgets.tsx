"use client";

import { Bell, BellOff, BellRing, Pause, Play, RotateCcw, Timer as TimerIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Capacitor } from "@capacitor/core";
import { LocalNotifications } from "@capacitor/local-notifications";
import { useNotes } from "@/lib/store";
import type { Note, ReminderBlock, TimerBlock } from "@/lib/types";
import { cn } from "@/lib/utils";

/* Local notifications are native-only; the browser keeps reminders in-app. */
async function scheduleReminder(block: ReminderBlock): Promise<"scheduled" | "permission" | "unsupported"> {
  if (!Capacitor.isNativePlatform() || !Capacitor.isPluginAvailable("LocalNotifications")) return "unsupported";
  try {
    let permission = await LocalNotifications.checkPermissions();
    if (permission.display !== "granted") permission = await LocalNotifications.requestPermissions();
    if (permission.display !== "granted") return "permission";
    const at = new Date(block.at);
    if (Number.isNaN(at.getTime()) || at.getTime() < Date.now() - 60_000) return "unsupported";
    // Stable numeric id from the block id so re-scheduling replaces the old one.
    let hash = 0;
    for (const char of block.id) hash = (hash * 31 + char.charCodeAt(0)) % 2_000_000_000;
    await LocalNotifications.cancel({ notifications: [{ id: hash }] }).catch(() => {});
    await LocalNotifications.schedule({
      notifications: [
        {
          id: hash,
          title: "Moonship reminder",
          body: block.text || "Your note reminder",
          schedule: { at },
        },
      ],
    });
    return "scheduled";
  } catch {
    return "unsupported";
  }
}

async function cancelReminder(blockId: string): Promise<void> {
  if (!Capacitor.isNativePlatform() || !Capacitor.isPluginAvailable("LocalNotifications")) return;
  let hash = 0;
  for (const char of blockId) hash = (hash * 31 + char.charCodeAt(0)) % 2_000_000_000;
  await LocalNotifications.cancel({ notifications: [{ id: hash }] }).catch(() => {});
}

const pad = (value: number) => String(value).padStart(2, "0");

export function ReminderBlockView({ note, block }: { note: Note; block: ReminderBlock }) {
  const { updateBlock } = useNotes();
  const [at, setAt] = useState(block.at);
  const [notice, setNotice] = useState<string | null>(null);
  const due = block.at ? new Date(block.at) : null;
  const overdue = due && !block.done && due.getTime() < Date.now();

  const patch = (value: Partial<ReminderBlock>) =>
    updateBlock(note.id, block.id, (current) => (current.kind === "reminder" ? { ...current, ...value } : current));

  const save = async (nextAt: string) => {
    setAt(nextAt);
    if (!nextAt) {
      patch({ at: "", done: false });
      await cancelReminder(block.id);
      setNotice(null);
      return;
    }
    patch({ at: nextAt, done: false });
    const result = await scheduleReminder({ ...block, at: nextAt, done: false });
    setNotice(
      result === "scheduled"
        ? "Notification scheduled."
        : result === "permission"
          ? "Notifications are blocked - the reminder shows in the note only."
          : "The reminder is saved in the note.",
    );
  };

  const quick = (minutes: number) => {
    const date = new Date(Date.now() + minutes * 60_000);
    const local = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
    void save(local);
  };

  return (
    <div className="rounded-2xl border border-ink/10 bg-white/40 px-3 py-2.5">
      <div className="flex items-center gap-2">
        {block.done ? <BellOff size={14} className="shrink-0 text-ink-soft" /> : <Bell size={14} className="shrink-0 text-ink-soft" />}
        <input
          value={block.text}
          onChange={(event) => patch({ text: event.target.value })}
          placeholder="Remind me about…"
          aria-label="Reminder text"
          className="min-w-0 flex-1 bg-transparent text-[14px] text-ink outline-none placeholder:text-ink-soft/60"
        />
        {block.at ? (
          <button
            type="button"
            aria-label="Clear reminder"
            onClick={() => void save("")}
            className="grid size-6 shrink-0 place-items-center rounded-full text-ink/40 transition hover:bg-black/5 hover:text-ink"
          >
            <BellOff size={12} />
          </button>
        ) : null}
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        {[
          { label: "In 1 hour", minutes: 60 },
          { label: "Tonight 8pm", minutes: -1 },
          { label: "Tomorrow 9am", minutes: -2 },
        ].map((option) => (
          <button
            key={option.label}
            type="button"
            onClick={() => {
              if (option.minutes > 0) return quick(option.minutes);
              const date = new Date();
              if (option.minutes === -1) {
                date.setHours(20, 0, 0, 0);
                if (date.getTime() < Date.now()) date.setDate(date.getDate() + 1);
              } else {
                date.setDate(date.getDate() + 1);
                date.setHours(9, 0, 0, 0);
              }
              void save(
                `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`,
              );
            }}
            className="rounded-full bg-ink/8 px-2.5 py-1 text-[11px] font-semibold text-ink-soft transition hover:bg-ink/15"
          >
            {option.label}
          </button>
        ))}
        <input
          type="datetime-local"
          value={at}
          aria-label="Reminder time"
          onChange={(event) => void save(event.target.value)}
          className="ml-auto rounded-full border border-ink/10 bg-white/60 px-2 py-1 text-[11px] text-ink-soft outline-none"
        />
      </div>

      {block.at ? (
        <p className={cn("mt-1.5 text-[11px] font-medium", overdue ? "text-[#B3261E]" : "text-ink-soft")}>
          <BellRing size={11} className="mr-1 inline" />
          {overdue ? "Was due" : "Reminder"} {new Date(block.at).toLocaleString()}
          {notice ? ` · ${notice}` : ""}
        </p>
      ) : null}
    </div>
  );
}

export function TimerBlockView({ note, block }: { note: Note; block: TimerBlock }) {
  const { updateBlock, removeBlock } = useNotes();
  const [remaining, setRemaining] = useState(block.duration);
  const [running, setRunning] = useState(false);
  const [finished, setFinished] = useState(false);
  const endRef = useRef<number | null>(null);
  const chimeRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (!running) return;
    const end = endRef.current ?? Date.now() + remaining * 1000;
    endRef.current = end;
    const tick = () => {
      const left = Math.max(0, Math.round((end - Date.now()) / 1000));
      setRemaining(left);
      if (left === 0) {
        setRunning(false);
        setFinished(true);
        endRef.current = null;
        chimeRef.current?.();
      }
    };
    tick();
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running]);

  // A soft two-note chime when the countdown ends.
  chimeRef.current = () => {
    try {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      const ctx = new Ctor();
      [660, 880].forEach((frequency, index) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.value = frequency;
        const start = ctx.currentTime + index * 0.18;
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(0.12, start + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.5);
        osc.connect(gain).connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.55);
      });
    } catch {
      /* no audio available */
    }
  };

  const patch = (value: Partial<TimerBlock>) =>
    updateBlock(note.id, block.id, (current) => (current.kind === "timer" ? { ...current, ...value } : current));

  const progress = block.duration > 0 ? remaining / block.duration : 0;
  const minutes = Math.floor(remaining / 60);
  const seconds = remaining % 60;

  return (
    <div className="flex items-center gap-3 rounded-2xl border border-ink/10 bg-white/40 px-3 py-2.5">
      <span className="relative grid size-11 shrink-0 place-items-center">
        <svg viewBox="0 0 44 44" className="absolute inset-0 size-full -rotate-90" aria-hidden>
          <circle cx="22" cy="22" r="19" fill="none" stroke="rgba(26,26,26,0.12)" strokeWidth="3.5" />
          <circle
            cx="22"
            cy="22"
            r="19"
            fill="none"
            stroke="#1A1A1A"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeDasharray={2 * Math.PI * 19}
            strokeDashoffset={2 * Math.PI * 19 * (1 - progress)}
            className="transition-[stroke-dashoffset] duration-300"
          />
        </svg>
        <TimerIcon size={15} className="text-ink-soft" />
      </span>

      <div className="min-w-0 flex-1">
        <input
          value={block.label}
          onChange={(event) => patch({ label: event.target.value })}
          placeholder="Timer label"
          aria-label="Timer label"
          className="w-full bg-transparent text-[13px] font-medium text-ink outline-none placeholder:text-ink-soft/60"
        />
        <p className={cn("text-[20px] font-semibold leading-tight tabular-nums", finished ? "text-[#B3261E]" : "text-ink")}>
          {pad(minutes)}:{pad(seconds)}
          {finished ? <span className="ml-1.5 text-[11px] font-medium text-ink-soft">done</span> : null}
        </p>
      </div>

      <div className="flex shrink-0 items-center gap-1">
        {[60, 300, 600].map((seconds) => (
          <button
            key={seconds}
            type="button"
            onClick={() => {
              setRunning(false);
              setFinished(false);
              endRef.current = null;
              patch({ duration: seconds });
              setRemaining(seconds);
            }}
            className={cn(
              "rounded-full px-2 py-1 text-[10px] font-semibold transition",
              block.duration === seconds ? "bg-ink text-card-cream" : "bg-ink/8 text-ink-soft hover:bg-ink/15",
            )}
          >
            {seconds / 60}m
          </button>
        ))}
        <button
          type="button"
          aria-label={running ? "Pause timer" : "Start timer"}
          onClick={() => {
            if (finished) {
              setFinished(false);
              setRemaining(block.duration);
              endRef.current = null;
              return;
            }
            setRunning((value) => {
              if (value) endRef.current = null;
              return !value;
            });
          }}
          className="grid size-8 place-items-center rounded-full bg-ink text-card-cream transition active:scale-90"
        >
          {running ? <Pause size={13} /> : <Play size={13} />}
        </button>
        <button
          type="button"
          aria-label="Reset timer"
          onClick={() => {
            setRunning(false);
            setFinished(false);
            endRef.current = null;
            setRemaining(block.duration);
          }}
          className="grid size-8 place-items-center rounded-full bg-ink/8 text-ink-soft transition hover:bg-ink/15 active:scale-90"
        >
          <RotateCcw size={13} />
        </button>
        <button
          type="button"
          aria-label="Remove timer"
          onClick={() => removeBlock(note.id, block.id)}
          className="grid size-7 place-items-center rounded-full text-ink/35 transition hover:bg-black/5 hover:text-ink"
        >
          ×
        </button>
      </div>
    </div>
  );
}
