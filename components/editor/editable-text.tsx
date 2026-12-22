"use client";

import { useEffect, useRef } from "react";
import type { Mark, ParagraphBlock } from "@/lib/types";

export interface SelectionPayload {
  blockId: string;
  text: string;
  rect: { top: number; left: number; width: number; height: number };
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Build the contentEditable HTML for a block, wrapping marked ranges. */
export function renderMarkedHtml(text: string, marks: Mark[] = []): string {
  const inside = marks.filter((mark) => mark.end > mark.start);
  if (inside.length === 0) return escapeHtml(text);

  const points = new Set<number>([0, text.length]);
  for (const mark of inside) {
    points.add(Math.max(0, Math.min(mark.start, text.length)));
    points.add(Math.max(0, Math.min(mark.end, text.length)));
  }
  const sorted = [...points].sort((a, b) => a - b);

  let html = "";
  for (let i = 0; i < sorted.length - 1; i += 1) {
    const start = sorted[i];
    const end = sorted[i + 1];
    if (end <= start) continue;
    let segment = escapeHtml(text.slice(start, end));
    const active = new Set(
      inside.filter((mark) => mark.start <= start && mark.end >= end).map((mark) => mark.style),
    );
    if (active.has("highlight")) segment = `<mark class="highlight-mark">${segment}</mark>`;
    if (active.has("bold")) segment = `<strong>${segment}</strong>`;
    if (active.has("italic")) segment = `<em>${segment}</em>`;
    html += segment;
  }
  return html;
}

/** Read text + marks back out of the DOM after editing. */
export function serializeEditable(element: HTMLElement): { text: string; marks: Mark[] } {
  let text = "";
  const marks: Mark[] = [];
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  let node = walker.nextNode();
  while (node) {
    const value = node.nodeValue ?? "";
    const start = text.length;
    text += value;

    let parent: Node | null = node.parentNode;
    let highlighted = false;
    let bold = false;
    let italic = false;
    while (parent && parent !== element) {
      if (parent instanceof HTMLElement) {
        const style = getComputedStyle(parent);
        const tag = parent.tagName;
        if (
          tag === "MARK" ||
          (style.backgroundColor && style.backgroundColor !== "rgba(0, 0, 0, 0)" && style.backgroundColor !== "transparent")
        ) {
          highlighted = true;
        }
        if (tag === "STRONG" || tag === "B" || Number(style.fontWeight) >= 600) bold = true;
        if (tag === "EM" || tag === "I" || style.fontStyle === "italic") italic = true;
      }
      parent = parent.parentNode;
    }

    if (value.trim()) {
      if (highlighted) marks.push({ start, end: start + value.length, style: "highlight" });
      if (bold) marks.push({ start, end: start + value.length, style: "bold" });
      if (italic) marks.push({ start, end: start + value.length, style: "italic" });
    }
    node = walker.nextNode();
  }
  return { text, marks };
}

interface EditableTextProps {
  block: ParagraphBlock;
  placeholder?: string;
  className?: string;
  onChange: (text: string) => void;
  onMarksChange?: (marks: Mark[]) => void;
  onSelectBlock?: (payload: SelectionPayload | null) => void;
  onFocusBlock?: () => void;
}

export function EditableText({
  block,
  placeholder,
  className,
  onChange,
  onMarksChange,
  onSelectBlock,
  onFocusBlock,
}: EditableTextProps) {
  const ref = useRef<HTMLDivElement>(null);
  const html = renderMarkedHtml(block.text, block.marks);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    if (document.activeElement === element) return;
    if (element.innerHTML !== html) element.innerHTML = html;
  }, [html]);

  const reportSelection = () => {
    const element = ref.current;
    const selection = window.getSelection();
    if (!element || !selection || selection.rangeCount === 0 || selection.isCollapsed) {
      onSelectBlock?.(null);
      return;
    }
    const range = selection.getRangeAt(0);
    if (!element.contains(range.commonAncestorContainer)) {
      onSelectBlock?.(null);
      return;
    }
    const rect = range.getBoundingClientRect();
    onSelectBlock?.({
      blockId: block.id,
      text: selection.toString(),
      rect: { top: rect.top, left: rect.left, width: rect.width, height: rect.height },
    });
  };

  const style = {
    fontFamily:
      block.font === "serif" ? "ui-serif, Georgia, serif" : block.font === "mono" ? "ui-monospace, Menlo, monospace" : undefined,
    textAlign: block.align ?? undefined,
    fontSize: block.size ? `${block.size}px` : undefined,
  } as const;

  return (
    <div
      ref={ref}
      contentEditable
      suppressContentEditableWarning
      role="textbox"
      aria-multiline
      aria-label={placeholder ?? "Note text"}
      data-editable={block.id}
      data-placeholder={placeholder}
      style={style}
      className={className}
      onInput={(event) => onChange(event.currentTarget.textContent ?? "")}
      onFocus={() => onFocusBlock?.()}
      onBlur={() => {
        const element = ref.current;
        if (!element) return;
        const { text, marks } = serializeEditable(element);
        if (text !== block.text) onChange(text);
        if (onMarksChange && JSON.stringify(marks) !== JSON.stringify(block.marks ?? [])) onMarksChange(marks);
        onSelectBlock?.(null);
      }}
      onMouseUp={reportSelection}
      onTouchEnd={reportSelection}
      onKeyUp={(event) => {
        if (event.shiftKey || event.key === "Escape") reportSelection();
      }}
    />
  );
}
