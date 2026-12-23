"use client";

import { Check, ChevronDown, ChevronUp, Crop, Plus, Trash2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useNotes } from "@/lib/store";
import type { Block, ImageBlock, Note, Presence } from "@/lib/types";
import { cn, initials, uid } from "@/lib/utils";
import { DrawingCanvas } from "./drawing-canvas";
import { ImageCropDialog, ImageSlideshow } from "./image-tools";
import { ReminderBlockView, TimerBlockView } from "./note-widgets";
import { EditableText, type SelectionPayload } from "./editable-text";

interface BlockViewProps {
  note: Note;
  block: Block;
  presence: Presence[];
  active: boolean;
  onFocusBlock: (blockId: string) => void;
  onSelectBlock: (payload: SelectionPayload | null) => void;
  isLast: boolean;
}

function PresencePin({ people }: { people: Presence[] }) {
  if (people.length === 0) return null;
  return (
    <div className="pointer-events-none absolute -top-2.5 right-1 z-10 flex -space-x-1.5">
      {people.slice(0, 3).map((person) => (
        <span
          key={person.user_id}
          title={`${person.full_name} is editing here`}
          className="presence-pin grid size-6 place-items-center rounded-full border-2 border-card-cream text-[9px] font-bold text-ink"
          style={{ backgroundColor: person.avatar_color }}
        >
          {initials(person.full_name)}
        </span>
      ))}
    </div>
  );
}

function ChecklistBlockView({ note, block }: { note: Note; block: Extract<Block, { kind: "checklist" }> }) {
  const { updateBlock } = useNotes();
  const [focusId, setFocusId] = useState<string | null>(null);
  const inputs = useRef<Record<string, HTMLInputElement | null>>({});

  useEffect(() => {
    if (focusId) inputs.current[focusId]?.focus();
  }, [focusId]);

  const updateItems = (updater: (items: typeof block.items) => typeof block.items) =>
    updateBlock(note.id, block.id, (current) =>
      current.kind === "checklist" ? { ...current, items: updater(current.items) } : current,
    );

  const addItem = (afterIndex = block.items.length - 1) => {
    const item = { id: uid("item"), text: "", done: false };
    updateItems((items) => {
      const next = [...items];
      next.splice(afterIndex + 1, 0, item);
      return next;
    });
    setFocusId(item.id);
  };

  const doneCount = block.items.filter((item) => item.done).length;
  const progress = block.items.length > 0 ? doneCount / block.items.length : 0;
  const dueDates = useRef<Record<string, HTMLInputElement | null>>({});

  return (
    <div className="flex flex-col gap-1.5">
      {/* #37: progress + bulk actions */}
      <div className="mb-0.5 flex items-center gap-2">
        <div className="h-1 min-w-0 flex-1 overflow-hidden rounded-full bg-ink/10" aria-hidden>
          <div
            className="h-full rounded-full bg-ink/60 transition-[width] duration-300"
            style={{ width: `${Math.round(progress * 100)}%` }}
          />
        </div>
        <span className="shrink-0 text-[10px] font-semibold tabular-nums text-ink-soft">
          {doneCount}/{block.items.length}
        </span>
        {doneCount > 0 ? (
          <button
            type="button"
            onClick={() => updateItems((items) => items.filter((entry) => !entry.done))}
            className="shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-semibold text-ink-soft transition hover:bg-black/5"
          >
            Clear done
          </button>
        ) : null}
      </div>
      {block.items.map((item, index) => (
        <div key={item.id} className="group flex items-center gap-2.5">
          <button
            type="button"
            role="checkbox"
            aria-checked={item.done}
            aria-label={`Mark ${item.text || "item"} as ${item.done ? "not done" : "done"}`}
            onClick={() =>
              updateItems((items) =>
                items.map((entry) => (entry.id === item.id ? { ...entry, done: !entry.done } : entry)),
              )
            }
            className={cn(
              "grid size-[19px] shrink-0 place-items-center rounded-full border-[1.6px] border-ink transition-colors",
              item.done && "bg-ink",
            )}
          >
            {item.done ? <Check size={11} strokeWidth={3.4} className="text-card-cream" /> : null}
          </button>
          <input
            ref={(element) => {
              inputs.current[item.id] = element;
            }}
            value={item.text}
            onChange={(event) =>
              updateItems((items) =>
                items.map((entry) => (entry.id === item.id ? { ...entry, text: event.target.value } : entry)),
              )
            }
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                addItem(index);
              }
              if (event.key === "Backspace" && item.text === "" && block.items.length > 1) {
                event.preventDefault();
                updateItems((items) => items.filter((entry) => entry.id !== item.id));
                setFocusId(block.items[index - 1]?.id ?? block.items[index + 1]?.id ?? null);
              }
            }}
            placeholder="List item"
            className={cn(
              "min-w-0 flex-1 border-b border-transparent bg-transparent py-0.5 text-[15px] leading-[1.5] text-ink outline-none placeholder:text-ink-soft/60 focus:border-ink/20",
              item.done && "text-ink-done line-through",
            )}
          />
          <button
            type="button"
            aria-label={item.due ? `Due ${item.due}. Change date` : "Add due date"}
            onClick={() => {
              const input = dueDates.current[item.id];
              if (!input) return;
              if (typeof input.showPicker === "function") input.showPicker();
              else input.click();
            }}
            className={cn(
              "shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-semibold transition",
              item.due
                ? new Date(`${item.due}T23:59`) < new Date()
                  ? "bg-[#B3261E]/10 text-[#B3261E]"
                  : "bg-ink/8 text-ink-soft"
                : "text-ink/35 hover:bg-black/5",
            )}
          >
            {item.due ? item.due.slice(5).replace("-", "/") : "📅"}
          </button>
          <input
            ref={(element) => {
              dueDates.current[item.id] = element;
            }}
            type="date"
            value={item.due ?? ""}
            aria-label={`Due date for ${item.text || "item"}`}
            onChange={(event) =>
              updateItems((items) =>
                items.map((entry) =>
                  entry.id === item.id ? { ...entry, due: event.target.value || undefined } : entry,
                ),
              )
            }
            className="sr-only"
          />
          {index > 0 ? (
            <button
              type="button"
              aria-label="Move item up"
              onClick={() =>
                updateItems((items) => {
                  const next = [...items];
                  [next[index - 1], next[index]] = [next[index], next[index - 1]];
                  return next;
                })
              }
              className="grid size-6 shrink-0 place-items-center rounded-full text-ink/35 opacity-0 transition group-focus-within:opacity-100 group-hover:opacity-100 hover:bg-black/5 hover:text-ink"
            >
              <ChevronUp size={13} />
            </button>
          ) : null}
          {index < block.items.length - 1 ? (
            <button
              type="button"
              aria-label="Move item down"
              onClick={() =>
                updateItems((items) => {
                  const next = [...items];
                  [next[index + 1], next[index]] = [next[index], next[index + 1]];
                  return next;
                })
              }
              className="grid size-6 shrink-0 place-items-center rounded-full text-ink/35 opacity-0 transition group-focus-within:opacity-100 group-hover:opacity-100 hover:bg-black/5 hover:text-ink"
            >
              <ChevronDown size={13} />
            </button>
          ) : null}
          <button
            type="button"
            aria-label="Remove item"
            onClick={() => updateItems((items) => items.filter((entry) => entry.id !== item.id))}
            className="grid size-6 shrink-0 place-items-center rounded-full text-ink/35 opacity-0 transition group-focus-within:opacity-100 group-hover:opacity-100 hover:bg-black/5 hover:text-ink"
          >
            <X size={13} />
          </button>
        </div>
      ))}
      <button
        type="button"
        onClick={() => addItem()}
        className="mt-0.5 flex w-fit items-center gap-1.5 rounded-full px-1.5 py-1 text-[12px] font-semibold text-ink/50 transition hover:bg-black/5 hover:text-ink"
      >
        <Plus size={13} /> Add item
      </button>
    </div>
  );
}

export function BlockView({ note, block, presence, active, onFocusBlock, onSelectBlock, isLast }: BlockViewProps) {
  const { updateBlock, removeBlock } = useNotes();
  // #19 / #20: slideshow over every image in the note + crop for this one.
  const [slideshowIndex, setSlideshowIndex] = useState<number | null>(null);
  const [cropping, setCropping] = useState(false);
  const imageBlocks = note.content.filter((entry): entry is ImageBlock => entry.kind === "image");

  const removeButton = (
    <button
      type="button"
      aria-label="Delete block"
      onClick={() => removeBlock(note.id, block.id)}
      className="absolute -right-1 top-1 z-10 grid size-6 place-items-center rounded-full bg-black/5 text-ink/35 opacity-0 transition group-focus-within:opacity-100 group-hover:opacity-100 hover:bg-black/10 hover:text-ink block-delete"
    >
      <Trash2 size={12} />
    </button>
  );

  if (block.kind === "checklist") {
    return (
      <div className="blurable group relative py-2" data-active={active}>
        <PresencePin people={presence} />
        {removeButton}
        <ChecklistBlockView note={note} block={block} />
      </div>
    );
  }

  if (block.kind === "image") {
    return (
      <div className="blurable group relative py-2" data-active={active}>
        <PresencePin people={presence} />
        {removeButton}
        <figure className="overflow-hidden rounded-2xl border border-ink/10 bg-white/45">
          <div className="relative">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={block.url}
              alt={block.alt ?? ""}
              className="max-h-64 w-full cursor-zoom-in bg-black/5 object-contain"
              draggable={false}
              onClick={() => setSlideshowIndex(imageBlocks.findIndex((entry) => entry.id === block.id))}
            />
            <button
              type="button"
              aria-label="Crop image"
              onClick={() => setCropping(true)}
              className="absolute right-2 top-2 grid size-8 place-items-center rounded-full bg-black/45 text-white backdrop-blur transition hover:bg-black/60 active:scale-90"
            >
              <Crop size={14} />
            </button>
          </div>
          <figcaption className="border-t border-ink/10 px-3 py-2">
            <input
              value={block.caption ?? ""}
              onChange={(event) =>
                updateBlock(note.id, block.id, (current) =>
                  current.kind === "image" ? { ...current, caption: event.target.value } : current,
                )
              }
              placeholder="Add a caption"
              className="w-full bg-transparent text-[12px] text-ink-soft outline-none placeholder:text-ink-soft/60"
            />
          </figcaption>
        </figure>
        {slideshowIndex !== null && slideshowIndex >= 0 ? (
          <ImageSlideshow
            images={imageBlocks.map((entry) => ({ id: entry.id, url: entry.url, caption: entry.caption }))}
            startIndex={slideshowIndex}
            onClose={() => setSlideshowIndex(null)}
          />
        ) : null}
        {cropping ? (
          <ImageCropDialog
            url={block.url}
            onCancel={() => setCropping(false)}
            onCrop={(dataUrl) => {
              updateBlock(note.id, block.id, (current) =>
                current.kind === "image" ? { ...current, url: dataUrl } : current,
              );
              setCropping(false);
            }}
          />
        ) : null}
      </div>
    );
  }

  if (block.kind === "drawing") {
    return (
      <div className="blurable group relative py-3" data-active={active}>
        <PresencePin people={presence} />
        {removeButton}
        <DrawingCanvas
          themeColor={note.color_theme}
          strokes={block.strokes}
          onChange={(strokes) =>
            updateBlock(note.id, block.id, (current) =>
              current.kind === "drawing" ? { ...current, strokes } : current,
            )
          }
        />
      </div>
    );
  }

  if (block.kind === "reminder") {
    return (
      <div className="blurable group relative py-2" data-active={active}>
        <PresencePin people={presence} />
        {removeButton}
        <ReminderBlockView note={note} block={block} />
      </div>
    );
  }

  if (block.kind === "timer") {
    return (
      <div className="blurable group relative py-2" data-active={active}>
        <PresencePin people={presence} />
        <TimerBlockView note={note} block={block} />
      </div>
    );
  }

  if (block.kind === "page") {
    // Page breaks are shown as dots in the page indicator, not as content.
    return null;
  }

  if (block.kind === "divider") {
    return (
      <div className="blurable group relative flex items-center gap-3 py-4" data-active={active}>
        {removeButton}
        <hr className="flex-1 border-ink/15" />
      </div>
    );
  }

  const heading = block.kind === "heading";
  const quote = block.kind === "quote";

  return (
    <div className="blurable group relative py-1.5" data-active={active}>
      <PresencePin people={presence} />
      {removeButton}
      <EditableText
        block={block}
        placeholder={
          isLast && !block.text
            ? "→ Tap here to continue"
            : heading
              ? "Heading"
              : quote
                ? "Quote"
                : "Write something…"
        }
        className={cn(
          "min-h-[1.6em] w-full text-ink",
          heading && "text-[23px] font-semibold leading-tight tracking-[-0.02em]",
          quote && "border-l-[3px] border-ink/25 pl-3 italic text-ink-soft",
          !heading && !quote && "text-[16px] leading-[1.55]",
        )}
        onChange={(text) =>
          updateBlock(note.id, block.id, (current) =>
            "text" in current ? { ...current, text } : current,
          )
        }
        onMarksChange={(marks) =>
          updateBlock(note.id, block.id, (current) =>
            "text" in current ? { ...current, marks } : current,
          )
        }
        onFocusBlock={() => onFocusBlock(block.id)}
        onSelectBlock={onSelectBlock}
      />
    </div>
  );
}
