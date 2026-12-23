"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Plus, Sparkles, Tags, Trash2, X } from "lucide-react";
import { useState } from "react";
import { useNotes } from "@/lib/store";
import { commitHaptic, tapHaptic } from "@/lib/native/haptics";

interface ManageCategoriesProps {
  open: boolean;
  onClose: () => void;
}

// #28: a broad picker plus a free-text field, so every emoji is available
// (the system keyboard can type any one of them).
const EMOJI_GROUPS: Array<{ label: string; emoji: string[] }> = [
  { label: "Notes", emoji: ["📝", "🗒️", "📄", "📃", "📑", "📓", "📔", "📕", "📗", "📘", "📙", "📚", "🗂️", "🗃️", "📋", "📌", "📍", "🔖"] },
  { label: "Work", emoji: ["💼", "🎓", "💡", "🎯", "🏆", "⚙️", "🔧", "🔨", "🛠️", "🧭", "📈", "📉", "📊", "💰", "💳", "📅", "⏰", "✅"] },
  { label: "Life", emoji: ["🌿", "🌱", "🌸", "🌼", "🍀", "🛒", "🍎", "🍞", "☕", "🍵", "🏠", "🛏️", "🧺", "🧹", "💊", "🏥", "🐾", "👶"] },
  { label: "Fun", emoji: ["🎨", "🎙️", "🎵", "🎮", "🎬", "📷", "🎧", "🚀", "✈️", "🌍", "🔥", "⭐", "🌈", "🎉", "🎁", "🪐", "🌙", "☀️"] },
  { label: "Marks", emoji: ["🔁", "🔴", "🟠", "🟡", "🟢", "🔵", "🟣", "⚫", "⚪", "❤️", "🧡", "💛", "💚", "💙", "💜", "⚠️", "❗", "❓"] },
];

export function ManageCategories({ open, onClose }: ManageCategoriesProps) {
  const { categories, notes, createCategory, deleteCategory } = useNotes();
  const [name, setName] = useState("");
  const [emoji, setEmoji] = useState("📝");

  const submit = () => {
    void commitHaptic();
    const trimmed = name.trim();
    if (!trimmed) return;
    createCategory(trimmed, emoji);
    setName("");
  };

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          className="fixed inset-0 z-50 flex items-end justify-center"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <button
            type="button"
            aria-label="Close categories"
            onClick={onClose}
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Manage categories"
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", stiffness: 380, damping: 36 }}
            className="relative w-full max-w-md rounded-t-sheet border border-b-0 border-hairline bg-[#121214] px-4 pb-[max(20px,env(safe-area-inset-bottom))] pt-3 shadow-sheet"
          >
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-white/20" />
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Tags size={16} className="text-muted" />
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">
                  Manage categories
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="grid size-8 place-items-center rounded-full bg-white/10 text-white"
              >
                <X size={15} />
              </button>
            </div>

            <ul className="flex max-h-[44dvh] flex-col gap-1 overflow-y-auto">
              {categories.map((category) => {
                const count = notes.filter((note) => note.category_id === category.id).length;
                return (
                  <li
                    key={category.id}
                    className="flex items-center gap-3 rounded-2xl bg-white/[0.04] px-3 py-2.5"
                  >
                    <span
                      className="grid size-10 shrink-0 place-items-center rounded-full text-lg"
                      style={{ backgroundColor: category.color_hex }}
                      aria-hidden
                    >
                      {category.emoji}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-1.5 truncate text-[15px] font-medium text-white">
                        {category.name}
                        {category.is_ai_generated ? (
                          <Sparkles size={12} className="shrink-0 text-highlight" aria-label="AI generated" />
                        ) : null}
                      </p>
                      <p className="text-xs text-muted">
                        {count} {count === 1 ? "note" : "notes"}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        void commitHaptic();
                        deleteCategory(category.id);
                      }}
                      aria-label={`Delete ${category.name}`}
                      className="grid size-9 place-items-center rounded-full text-muted transition hover:bg-white/10 hover:text-[#F87171] active:scale-90"
                    >
                      <Trash2 size={16} />
                    </button>
                  </li>
                );
              })}
            </ul>

            <div className="mt-4 rounded-2xl border border-hairline bg-surface p-3">
              <p className="mb-2 text-xs font-semibold uppercase tracking-[0.12em] text-muted">
                New category
              </p>
              <div className="flex items-center gap-2">
                <input
                  value={emoji}
                  onChange={(event) => setEmoji(event.target.value.slice(0, 2) || "📝")}
                  aria-label="Category emoji"
                  className="size-10 shrink-0 rounded-full border border-hairline bg-[#0f0f11] text-center text-lg outline-none focus:border-white/40"
                />
                <input
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") submit();
                  }}
                  placeholder="Category name"
                  aria-label="Category name"
                  className="min-w-0 flex-1 rounded-full border border-hairline bg-[#0f0f11] px-4 py-2.5 text-[15px] text-white placeholder:text-muted/70 outline-none focus:border-white/40"
                />
                <button
                  type="button"
                  onClick={submit}
                  aria-label="Add category"
                  className="grid size-10 shrink-0 place-items-center rounded-full bg-white text-black transition active:scale-90 disabled:opacity-40"
                  disabled={!name.trim()}
                >
                  <Plus size={18} strokeWidth={2.6} />
                </button>
              </div>
              <div className="mt-2 max-h-40 overflow-y-auto rounded-xl bg-black/20 p-2">
                {EMOJI_GROUPS.map((group) => (
                  <div key={group.label} className="mb-1.5 last:mb-0">
                    <p className="px-1 pb-1 text-[9px] font-bold uppercase tracking-[0.14em] text-muted/70">
                      {group.label}
                    </p>
                    <div className="flex flex-wrap gap-1">
                      {group.emoji.map((choice) => (
                        <button
                          key={choice}
                          type="button"
                          onClick={() => {
                          void tapHaptic();
                          setEmoji(choice);
                        }}
                          aria-pressed={emoji === choice}
                          className={
                            emoji === choice
                              ? "grid size-8 place-items-center rounded-full bg-white/20 text-sm ring-1 ring-white/40"
                              : "grid size-8 place-items-center rounded-full text-sm transition hover:bg-white/10"
                          }
                          aria-label={`Use ${choice}`}
                        >
                          {choice}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
              <p className="mt-1.5 px-1 text-[10px] leading-snug text-muted">
                Or type any emoji in the box above with your keyboard.
              </p>
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
