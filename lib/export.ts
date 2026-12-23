"use client";

import type { Block, ImageBlock, Note, Stroke } from "@/lib/types";

/**
 * #46: export a note as an uneditable PDF or as paged images.
 *
 * The PDF is written byte by byte here (no library): Helvetica text, JPEG
 * images for photos and sketches, and the note's page breaks become PDF pages.
 */

const PAGE_W = 595; // A4 points
const PAGE_H = 842;
const MARGIN = 48;
const CONTENT_W = PAGE_W - MARGIN * 2;

/* ------------------------------------------------------------------ */
/* helpers                                                             */
/* ------------------------------------------------------------------ */

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "");
  const full = clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean;
  const value = Number.parseInt(full.slice(0, 6), 16);
  if (!Number.isFinite(value)) return [0.96, 0.93, 0.85];
  return [((value >> 16) & 255) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255];
}

const rgb = (hex: string) => hexToRgb(hex).map((v) => v.toFixed(3)).join(" ");

/** Escape text for a PDF string literal; drop characters the base fonts can't show. */
function pdfText(text: string): string {
  return text
    .replace(/[\\()]/g, (m) => `\\${m}`)
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, "?")
    .replace(/\r/g, "");
}

let measureContext: CanvasRenderingContext2D | null = null;
function measure(text: string, size: number, bold: boolean): number {
  if (typeof document !== "undefined") {
    if (!measureContext) measureContext = document.createElement("canvas").getContext("2d");
    if (measureContext) {
      measureContext.font = `${bold ? "bold " : ""}${size}px Helvetica, Arial, sans-serif`;
      return measureContext.measureText(text).width;
    }
  }
  return text.length * size * 0.52;
}

function wrap(text: string, size: number, bold: boolean, maxWidth: number): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split("\n")) {
    const words = paragraph.split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lines.push("");
      continue;
    }
    let line = "";
    for (const word of words) {
      const candidate = line ? `${line} ${word}` : word;
      if (measure(candidate, size, bold) > maxWidth && line) {
        lines.push(line);
        line = word;
      } else {
        line = candidate;
      }
    }
    if (line) lines.push(line);
  }
  return lines;
}

/** Pages of the note: split on page-break blocks (#47). */
export function notePages(note: Note): Block[][] {
  const pages: Block[][] = [[]];
  for (const block of note.content) {
    if (block.kind === "page") {
      pages.push([]);
      continue;
    }
    pages[pages.length - 1].push(block);
  }
  return pages;
}

/* ------------------------------------------------------------------ */
/* drawing -> canvas                                                   */
/* ------------------------------------------------------------------ */

export function renderDrawing(
  ctx: CanvasRenderingContext2D,
  strokes: Stroke[],
  width: number,
  height: number,
): void {
  const sx = width / 320;
  const sy = height / 180;
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const stroke of strokes) {
    ctx.strokeStyle = stroke.color;
    ctx.fillStyle = stroke.color;
    const opacity =
      stroke.brush === "highlighter" ? 0.32 : stroke.brush === "pencil" ? 0.55 : stroke.brush === "marker" ? 0.82 : 1;
    ctx.globalAlpha = opacity;
    const base = stroke.width * (stroke.brush === "highlighter" ? 4.2 : stroke.brush === "marker" ? 2.2 : 1);

    if (stroke.shape) {
      const a = stroke.points[0] ?? { x: 0, y: 0 };
      const b = stroke.points[stroke.points.length - 1] ?? a;
      const x = Math.min(a.x, b.x) * sx;
      const y = Math.min(a.y, b.y) * sy;
      const w = Math.abs(b.x - a.x) * sx;
      const h = Math.abs(b.y - a.y) * sy;
      ctx.lineWidth = Math.max(1, stroke.width);
      ctx.beginPath();
      if (stroke.shape === "line" || stroke.shape === "ruler") {
        ctx.moveTo(a.x * sx, a.y * sy);
        ctx.lineTo(b.x * sx, b.y * sy);
      } else if (stroke.shape === "arrow") {
        ctx.moveTo(a.x * sx, a.y * sy);
        ctx.lineTo(b.x * sx, b.y * sy);
        const angle = Math.atan2(b.y - a.y, b.x - a.x);
        const size = 7 + stroke.width * 2;
        const hx = b.x - Math.cos(angle) * size;
        const hy = b.y - Math.sin(angle) * size;
        ctx.moveTo(hx + Math.cos(angle + Math.PI / 2) * size * 0.55, hy + Math.sin(angle + Math.PI / 2) * size * 0.55);
        ctx.lineTo(b.x * sx, b.y * sy);
        ctx.lineTo(hx + Math.cos(angle - Math.PI / 2) * size * 0.55, hy + Math.sin(angle - Math.PI / 2) * size * 0.55);
      } else if (stroke.shape === "rect") {
        ctx.rect(x, y, w, h);
      } else {
        ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
      }
      ctx.stroke();
      continue;
    }

    const points = stroke.points;
    if (points.length < 2) continue;
    const pressure = points.some((point) => point.p !== undefined);
    if (pressure) {
      for (let i = 1; i < points.length; i += 1) {
        const a = points[i - 1];
        const b = points[i];
        const p = ((a.p ?? 0.5) + (b.p ?? 0.5)) / 2;
        ctx.lineWidth = Math.max(0.4, base * (0.35 + p * 1.3));
        ctx.beginPath();
        ctx.moveTo(a.x * sx, a.y * sy);
        ctx.lineTo(b.x * sx, b.y * sy);
        ctx.stroke();
      }
    } else {
      ctx.lineWidth = base;
      ctx.beginPath();
      ctx.moveTo(points[0].x * sx, points[0].y * sy);
      for (let i = 1; i < points.length - 1; i += 1) {
        const midX = ((points[i].x + points[i + 1].x) / 2) * sx;
        const midY = ((points[i].y + points[i + 1].y) / 2) * sy;
        ctx.quadraticCurveTo(points[i].x * sx, points[i].y * sy, midX, midY);
      }
      const last = points[points.length - 1];
      ctx.lineTo(last.x * sx, last.y * sy);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/* image loading                                                       */
/* ------------------------------------------------------------------ */

function loadImage(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = url;
  });
}

/** Convert any image URL (or sketch) into a JPEG data URL for the PDF. */
async function toJpeg(
  draw: (ctx: CanvasRenderingContext2D, width: number, height: number) => void,
  width: number,
  height: number,
): Promise<{ dataUrl: string; width: number; height: number } | null> {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  draw(ctx, canvas.width, canvas.height);
  return { dataUrl: canvas.toDataURL("image/jpeg", 0.85), width: canvas.width, height: canvas.height };
}

function jpegBytes(dataUrl: string): Uint8Array {
  const base64 = dataUrl.split(",")[1] ?? "";
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function jpegSize(bytes: Uint8Array): { width: number; height: number } {
  // SOF marker scan for the real pixel size.
  for (let i = 2; i + 9 < bytes.length; ) {
    if (bytes[i] !== 0xff) {
      i += 1;
      continue;
    }
    const marker = bytes[i + 1];
    const length = (bytes[i + 2] << 8) | bytes[i + 3];
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      return { height: (bytes[i + 5] << 8) | bytes[i + 6], width: (bytes[i + 7] << 8) | bytes[i + 8] };
    }
    i += 2 + length;
  }
  return { width: 1, height: 1 };
}

/* ------------------------------------------------------------------ */
/* PDF writer                                                          */
/* ------------------------------------------------------------------ */

class PdfDocument {
  private objects: Uint8Array[] = [];
  private encoder = new TextEncoder();

  addObject(bytes: Uint8Array | string): number {
    this.objects.push(typeof bytes === "string" ? this.encoder.encode(bytes) : bytes);
    return this.objects.length;
  }

  /** Reserve an id whose contents are filled in later (needed for circular refs). */
  reserve(): number {
    this.objects.push(this.encoder.encode("null"));
    return this.objects.length;
  }

  set(id: number, bytes: Uint8Array | string): void {
    this.objects[id - 1] = typeof bytes === "string" ? this.encoder.encode(bytes) : bytes;
  }

  addStream(dict: string, data: Uint8Array): number {
    const head = this.encoder.encode(`<< ${dict} /Length ${data.length} >>\nstream\n`);
    const tail = this.encoder.encode("\nendstream");
    const merged = new Uint8Array(head.length + data.length + tail.length);
    merged.set(head, 0);
    merged.set(data, head.length);
    merged.set(tail, head.length + data.length);
    return this.addObject(merged);
  }

  build(rootId: number): Blob {
    const chunks: Uint8Array[] = [];
    const offsets: number[] = [];
    let length = 0;
    const push = (bytes: Uint8Array) => {
      chunks.push(bytes);
      length += bytes.length;
    };
    push(this.encoder.encode("%PDF-1.4\n%\xE2\xE3\xCF\xD3\n"));
    this.objects.forEach((object, index) => {
      offsets.push(length);
      push(this.encoder.encode(`${index + 1} 0 obj\n`));
      push(object);
      push(this.encoder.encode("\nendobj\n"));
    });
    const xref = length;
    let table = `xref\n0 ${this.objects.length + 1}\n0000000000 65535 f \n`;
    for (const offset of offsets) table += `${String(offset).padStart(10, "0")} 00000 n \n`;
    table += `trailer\n<< /Size ${this.objects.length + 1} /Root ${rootId} 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
    push(this.encoder.encode(table));
    return new Blob(chunks as BlobPart[], { type: "application/pdf" });
  }
}

interface PdfPage {
  content: string[];
}

export async function exportNoteToPdf(note: Note): Promise<Blob> {
  const doc = new PdfDocument();
  const pages: PdfPage[] = [];
  const images: Array<{ name: string; bytes: Uint8Array; width: number; height: number }> = [];

  let page: PdfPage = { content: [] };
  pages.push(page);
  let y = PAGE_H - MARGIN;

  const [bgR, bgG, bgB] = hexToRgb(note.color_theme);
  const startPage = () => {
    page.content.unshift(`q ${bgR} ${bgG} ${bgB} rg 0 0 ${PAGE_W} ${PAGE_H} re f Q`);
  };
  startPage();

  const newPage = () => {
    page = { content: [] };
    pages.push(page);
    startPage();
    y = PAGE_H - MARGIN;
  };

  const ensure = (needed: number) => {
    if (y - needed < MARGIN) newPage();
  };

  const drawText = (
    text: string,
    { size = 12, bold = false, color = "#1A1A1A", lineHeight = 1.4 }: { size?: number; bold?: boolean; color?: string; lineHeight?: number } = {},
  ) => {
    const lines = wrap(text, size, bold, CONTENT_W);
    const leading = size * lineHeight;
    for (const line of lines) {
      ensure(leading);
      y -= leading;
      page.content.push(
        `BT ${rgb(color)} rg /${bold ? "F2" : "F1"} ${size} Tf 1 0 0 1 ${MARGIN} ${y.toFixed(1)} Tm (${pdfText(line)}) Tj ET`,
      );
    }
  };

  const drawImageBlock = async (image: { dataUrl: string; width: number; height: number }) => {
    const bytes = jpegBytes(image.dataUrl);
    const size = jpegSize(bytes);
    const displayW = Math.min(CONTENT_W, size.width);
    const displayH = (size.height / size.width) * displayW;
    // Large images move to their own page when they don't fit.
    if (displayH > PAGE_H - MARGIN * 2) {
      const scale = (PAGE_H - MARGIN * 2) / displayH;
      return drawImageBlock({ ...image, width: displayW * scale, height: displayH * scale });
    }
    ensure(displayH + 8);
    const name = `Im${images.length + 1}`;
    images.push({ name, bytes, width: size.width, height: size.height });
    y -= displayH;
    page.content.push(
      `q ${displayW.toFixed(1)} 0 0 ${displayH.toFixed(1)} ${MARGIN} ${y.toFixed(1)} cm /${name} Do Q`,
    );
    y -= 8;
  };

  // Title
  drawText(note.title || "Untitled Note", { size: 22, bold: true, lineHeight: 1.25 });
  drawText(new Date(note.updated_at).toLocaleString(), { size: 9, color: "#6E6856" });
  y -= 10;

  for (const block of note.content) {
    if (block.kind === "page") {
      newPage();
      continue;
    }
    if (block.kind === "paragraph" || block.kind === "quote") {
      drawText(block.text || " ", { size: block.size ?? 12, color: block.kind === "quote" ? "#6E6856" : "#1A1A1A" });
      y -= 4;
      continue;
    }
    if (block.kind === "heading") {
      y -= 4;
      drawText(block.text, { size: 17, bold: true });
      y -= 2;
      continue;
    }
    if (block.kind === "checklist") {
      for (const item of block.items) {
        drawText(`${item.done ? "[x]" : "[ ]"} ${item.text}`, { size: 12, color: item.done ? "#6B3828" : "#1A1A1A" });
      }
      y -= 4;
      continue;
    }
    if (block.kind === "divider") {
      ensure(12);
      y -= 6;
      page.content.push(`q 0.4 0.4 0.4 RG 0.8 w ${MARGIN} ${y.toFixed(1)} m ${PAGE_W - MARGIN} ${y.toFixed(1)} l S Q`);
      y -= 6;
      continue;
    }
    if (block.kind === "image") {
      const image = await loadImage((block as ImageBlock).url);
      if (!image) {
        drawText(`[Image: ${block.alt ?? "unavailable"}]`, { size: 10, color: "#6E6856" });
        continue;
      }
      const prepared = await toJpeg(
        (ctx, width, height) => ctx.drawImage(image, 0, 0, width, height),
        Math.min(1200, image.naturalWidth || 800),
        Math.min(1200, image.naturalHeight || 600),
      );
      if (prepared) await drawImageBlock(prepared);
      if (block.caption) drawText(block.caption, { size: 9, color: "#6E6856" });
      continue;
    }
    if (block.kind === "drawing") {
      const prepared = await toJpeg(
        (ctx, width, height) => renderDrawing(ctx, block.strokes, width, height),
        640,
        360,
      );
      if (prepared) await drawImageBlock(prepared);
      continue;
    }
    if (block.kind === "reminder") {
      drawText(`Reminder: ${block.text || "(no text)"} - ${new Date(block.at).toLocaleString()}`, { size: 11, color: "#5E5118" });
      continue;
    }
    if (block.kind === "timer") {
      drawText(`Timer: ${block.label || "Timer"} - ${Math.round(block.duration / 60)} min`, { size: 11, color: "#5E5118" });
    }
  }

  // Objects: fonts, image XObjects, one content stream per page, page objects,
  // the pages tree and the catalog.
  const font1 = doc.addObject("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
  const font2 = doc.addObject("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");
  const imageIds = images.map((image) =>
    doc.addStream(
      `/Type /XObject /Subtype /Image /Width ${image.width} /Height ${image.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode`,
      image.bytes,
    ),
  );
  const contentIds = pages.map((entry) => doc.addStream("", new TextEncoder().encode(entry.content.join("\n"))));
  const pagesId = doc.reserve();
  const xobjects = images.map((image, index) => `/${image.name} ${imageIds[index]} 0 R`).join(" ");
  const pageIds = contentIds.map((contentId) =>
    doc.addObject(
      `<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Resources << /Font << /F1 ${font1} 0 R /F2 ${font2} 0 R >> ${
        xobjects ? `/XObject << ${xobjects} >>` : ""
      } >> /Contents ${contentId} 0 R >>`,
    ),
  );
  doc.set(pagesId, `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pageIds.length} >>`);
  const catalogId = doc.addObject(`<< /Type /Catalog /Pages ${pagesId} 0 R >>`);

  return doc.build(catalogId);
}

/* ------------------------------------------------------------------ */
/* paged images                                                        */
/* ------------------------------------------------------------------ */

export async function exportNotePageImages(note: Note): Promise<Array<{ name: string; blob: Blob }>> {
  const pages = notePages(note);
  const results: Array<{ name: string; blob: Blob }> = [];
  const scale = 2;
  const width = 800;

  for (let pageIndex = 0; pageIndex < pages.length; pageIndex += 1) {
    const canvas = document.createElement("canvas");
    canvas.width = width * scale;
    canvas.height = 1100 * scale;
    const ctx = canvas.getContext("2d");
    if (!ctx) continue;
    ctx.scale(scale, scale);
    ctx.fillStyle = note.color_theme;
    ctx.fillRect(0, 0, width, 1100);
    ctx.fillStyle = "#1A1A1A";
    let y = 64;

    const line = (text: string, size: number, bold: boolean, color = "#1A1A1A", indent = 40) => {
      ctx.fillStyle = color;
      ctx.font = `${bold ? "600 " : ""}${size}px "Plus Jakarta Sans", Helvetica, Arial, sans-serif`;
      const maxWidth = width - indent * 2;
      for (const part of wrap(text, size, bold, maxWidth)) {
        if (y > 1080) break;
        ctx.fillText(part, indent, y);
        y += size * 1.45;
      }
    };

    line(note.title || "Untitled Note", 26, true, "#1A1A1A", 32);
    y += 6;

    for (const block of pages[pageIndex]) {
      if (y > 1020) break;
      if (block.kind === "paragraph" || block.kind === "quote" || block.kind === "heading") {
        line(block.text, block.kind === "heading" ? 19 : (block.size ?? 14), block.kind === "heading", block.kind === "quote" ? "#6E6856" : "#1A1A1A");
        y += 4;
      } else if (block.kind === "checklist") {
        for (const item of block.items) line(`${item.done ? "☑" : "☐"} ${item.text}`, 14, false, item.done ? "#6B3828" : "#1A1A1A");
        y += 4;
      } else if (block.kind === "divider") {
        ctx.fillStyle = "rgba(26,26,26,0.2)";
        ctx.fillRect(40, y, width - 80, 1);
        y += 14;
      } else if (block.kind === "image") {
        const image = await loadImage(block.url);
        if (image) {
          const displayW = width - 80;
          const displayH = Math.min(320, (image.naturalHeight / image.naturalWidth) * displayW);
          if (y + displayH < 1080) {
            ctx.drawImage(image, 40, y, displayW, displayH);
            y += displayH + 10;
          }
        }
      } else if (block.kind === "drawing") {
        const h = 200;
        if (y + h < 1080) {
          renderDrawing(ctx, block.strokes, width - 80, h);
          y += h + 10;
        }
      } else if (block.kind === "reminder") {
        line(`⏰ ${block.text || "Reminder"} - ${new Date(block.at).toLocaleString()}`, 12, false, "#5E5118");
      } else if (block.kind === "timer") {
        line(`⏱️ ${block.label || "Timer"} - ${Math.round(block.duration / 60)} min`, 12, false, "#5E5118");
      }
    }

    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
    if (blob) {
      results.push({ name: `${(note.title || "note").replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").slice(0, 40) || "note"}-page-${pageIndex + 1}.png`, blob });
    }
  }
  return results;
}

/* ------------------------------------------------------------------ */
/* zip (stored) - one file instead of a share sheet per page           */
/* ------------------------------------------------------------------ */

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i += 1) {
    crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

/** Minimal ZIP with stored (uncompressed) entries - enough for a few PNGs. */
export async function zipFiles(files: Array<{ name: string; blob: Blob }>): Promise<Blob> {
  const encoder = new TextEncoder();
  const parts: BlobPart[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;
  const now = new Date();
  const dosTime = (now.getHours() << 11) | (now.getMinutes() << 5) | Math.floor(now.getSeconds() / 2);
  const dosDate = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();

  for (const file of files) {
    const nameBytes = encoder.encode(file.name);
    const data = new Uint8Array(await file.blob.arrayBuffer());
    const crc = crc32(data);
    const header = new Uint8Array(30 + nameBytes.length);
    const view = new DataView(header.buffer);
    view.setUint32(0, 0x04034b50, true);
    view.setUint16(4, 20, true);
    view.setUint16(6, 0, true); // stored
    view.setUint16(8, 0, true);
    view.setUint16(10, dosTime, true);
    view.setUint16(12, dosDate, true);
    view.setUint32(14, crc, true);
    view.setUint32(18, data.length, true);
    view.setUint32(22, data.length, true);
    view.setUint16(26, nameBytes.length, true);
    view.setUint16(28, 0, true);
    header.set(nameBytes, 30);
    parts.push(header, data);

    const entry = new Uint8Array(46 + nameBytes.length);
    const entryView = new DataView(entry.buffer);
    entryView.setUint32(0, 0x02014b50, true);
    entryView.setUint16(4, 20, true);
    entryView.setUint16(6, 20, true);
    entryView.setUint16(8, 0, true);
    entryView.setUint16(10, 0, true);
    entryView.setUint16(12, dosTime, true);
    entryView.setUint16(14, dosDate, true);
    entryView.setUint32(16, crc, true);
    entryView.setUint32(20, data.length, true);
    entryView.setUint32(24, data.length, true);
    entryView.setUint16(28, nameBytes.length, true);
    entryView.setUint32(42, offset, true);
    entry.set(nameBytes, 46);
    central.push(entry);

    offset += header.length + data.length;
  }

  const centralSize = central.reduce((sum, entry) => sum + entry.length, 0);
  const end = new Uint8Array(22);
  const endView = new DataView(end.buffer);
  endView.setUint32(0, 0x06054b50, true);
  endView.setUint16(8, files.length, true);
  endView.setUint16(10, files.length, true);
  endView.setUint32(12, centralSize, true);
  endView.setUint32(16, offset, true);

  return new Blob([...parts, ...central, end] as BlobPart[], { type: "application/zip" });
}
