import { randomUUID } from "node:crypto";
import { writeFileSync } from "node:fs";
import path from "node:path";
import { UPLOAD_DIR } from "./db";

const IMAGE_TYPES: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/avif": "avif",
  "image/svg+xml": "svg",
};

const AUDIO_TYPES: Record<string, string> = {
  "audio/webm": "webm",
  "audio/mp4": "mp4",
  "audio/mpeg": "mp3",
  "audio/wav": "wav",
  "audio/ogg": "ogg",
  "audio/x-m4a": "m4a",
};

export const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;

export type UploadKind = "image" | "audio";

function storeBytes(bytes: Uint8Array, mime: string, kind: UploadKind): string {
  if (bytes.byteLength > MAX_UPLOAD_BYTES) throw new Error("File is larger than 15 MB");
  const map = kind === "audio" ? AUDIO_TYPES : IMAGE_TYPES;
  const extension = map[mime];
  if (!extension) throw new Error(kind === "audio" ? "Unsupported audio format" : "Unsupported image format");
  const name = `${kind}-${Date.now()}-${randomUUID().slice(0, 8)}.${extension}`;
  const target = path.join(UPLOAD_DIR, name);
  if (!target.startsWith(UPLOAD_DIR + path.sep)) throw new Error("Invalid upload path");
  writeFileSync(target, bytes);
  return `/api/media/${name}`;
}

/** Store an upload on disk and return its public, same-origin URL. */
export async function saveUpload(file: File, kind: UploadKind = "image"): Promise<string> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  return storeBytes(bytes, file.type, kind);
}

export function saveUploadBytes(bytes: Uint8Array, mime: string, kind: UploadKind = "image"): string {
  return storeBytes(bytes, mime, kind);
}

export function mimeForName(name: string): string {
  const extension = path.extname(name).slice(1).toLowerCase();
  const all = { ...IMAGE_TYPES, ...AUDIO_TYPES };
  for (const [mime, ext] of Object.entries(all)) {
    if (ext === extension) return mime;
  }
  return "application/octet-stream";
}
