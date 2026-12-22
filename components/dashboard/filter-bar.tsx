"use client";

import { cn } from "@/lib/utils";
import { tapHaptic } from "@/lib/native/haptics";
import type { Category, FilterKey } from "@/lib/types";

interface FilterBarProps {
  categories: Category[];
  activeFilter: FilterKey;
  counts: Record<string, number>;
  onSelect: (filter: FilterKey) => void;
}

export function FilterBar({ categories, activeFilter, counts, onSelect }: FilterBarProps) {
  const pills: Array<{ key: FilterKey; label: string }> = [
    { key: "all", label: "All" },
    { key: "important", label: "Important" },
    { key: "todo", label: "To-do" },
    ...categories.map((category) => ({ key: category.id, label: category.name })),
  ];

  return (
    <div className="no-scrollbar flex gap-2 overflow-x-auto px-5 py-4" role="tablist" aria-label="Filter notes">
      {pills.map((pill) => {
        const active = activeFilter === pill.key;
        const count = counts[pill.key] ?? 0;
        return (
          <button
            key={pill.key}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => {
              void tapHaptic();
              onSelect(pill.key);
            }}
            className={cn(
              "flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-[13px] font-medium transition-colors duration-200",
              active
                ? "border-[1.5px] border-white text-white"
                : "border border-tabline text-muted hover:text-white/80",
            )}
          >
            <span>{pill.label}</span>
            {active ? (
              <span className="grid h-5 min-w-5 place-items-center rounded-full bg-[#2A2A2E] px-1.5 text-[11px] font-semibold tabular-nums text-white">
                {count}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
