"use client";

import type { AiAction, AiRequest, AiResult } from "./ai";

/**
 * Direct Gemini calls for the APK. The packaged app has no API server and no
 * Supabase project, so AI requests go straight from the WebView to Google.
 *
 * The key is injected at build time (NEXT_PUBLIC_GEMINI_API_KEY) and therefore
 * ships inside the APK: anyone who extracts the APK can read it. Treat it as a
 * burnable key and rotate it if it leaks.
 */

const MODEL = process.env.NEXT_PUBLIC_GEMINI_MODEL ?? "gemini-3.5-flash-lite";
const KEY = process.env.NEXT_PUBLIC_GEMINI_API_KEY ?? "";

export function directAiConfigured(): boolean {
  return KEY.length > 0;
}

function buildPrompt(request: AiRequest): string {
  if (request.action === "summarize") {
    return [
      "Summarize this note in 1-2 short sentences.",
      'Reply as JSON: {"summary": "..."}',
      "",
      request.text.slice(0, 12000),
    ].join("\n");
  }
  if (request.action === "title") {
    return [
      "Give this note a short, specific title (max 8 words, no quotes).",
      'Reply as JSON: {"title": "..."}',
      "",
      request.text.slice(0, 12000),
    ].join("\n");
  }
  return [
    "Pick the best matching category for this note.",
    `Categories: ${(request.categories ?? []).join(", ") || "(none)"}`,
    'Reply as JSON: {"category": "<one of the categories or null>"}',
    "",
    request.text.slice(0, 12000),
  ].join("\n");
}

interface GeminiResponse {
  candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  error?: { message?: string };
}

/** Runs one AI action straight against the Gemini API. */
export async function runGeminiDirect(request: AiRequest): Promise<AiResult> {
  if (!directAiConfigured()) {
    throw new Error("AI is not configured in this build.");
  }
  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(MODEL)}:generateContent?key=${encodeURIComponent(KEY)}`,
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: buildPrompt(request) }] }],
        generationConfig: { temperature: 0.2, responseMimeType: "application/json" },
      }),
      signal: AbortSignal.timeout(30_000),
    },
  );
  const data = (await response.json().catch(() => ({}))) as GeminiResponse;
  if (!response.ok) {
    throw new Error(data.error?.message ?? `AI request failed (${response.status})`);
  }
  const text = data.candidates?.[0]?.content?.parts?.map((part) => part.text ?? "").join("") ?? "";
  if (!text.trim()) throw new Error("AI returned an empty answer.");
  let parsed: Record<string, unknown> = {};
  try {
    parsed = JSON.parse(text) as Record<string, unknown>;
  } catch {
    // The model may wrap JSON in prose: take the first {...} block.
    const match = text.match(/\{[\s\S]*\}/);
    if (match) {
      try {
        parsed = JSON.parse(match[0]) as Record<string, unknown>;
      } catch {
        parsed = {};
      }
    }
  }
  if (request.action === "categorize") {
    const raw = typeof parsed.category === "string" ? parsed.category.trim() : null;
    const match =
      raw && (request.categories ?? []).find((name) => name.toLowerCase() === raw.toLowerCase());
    return { text, category: match ?? null };
  }
  const value =
    request.action === "title"
      ? typeof parsed.title === "string"
        ? parsed.title
        : typeof parsed.summary === "string"
          ? parsed.summary
          : text
      : typeof parsed.summary === "string"
        ? parsed.summary
        : text;
  return { text: value.trim().replace(/^["']|["']$/g, "") };
}

/** Transcribes a recorded voice note with Gemini (inline audio). */
export async function transcribeDirect(audio: Blob): Promise<string> {
  if (!directAiConfigured()) throw new Error("AI is not configured in this build.");
  const base64 = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "");
    reader.onerror = () => reject(reader.error ?? new Error("Unreadable audio"));
    reader.readAsDataURL(audio);
  });
  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(MODEL)}:generateContent?key=${encodeURIComponent(KEY)}`,
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        contents: [
          {
            role: "user",
            parts: [
              { text: "Transcribe this voice note accurately. Return only the transcript." },
              { inline_data: { mime_type: audio.type || "audio/webm", data: base64 } },
            ],
          },
        ],
        generationConfig: { temperature: 0 },
      }),
      signal: AbortSignal.timeout(60_000),
    },
  );
  const data = (await response.json().catch(() => ({}))) as GeminiResponse;
  if (!response.ok) throw new Error(data.error?.message ?? `Transcription failed (${response.status})`);
  return (
    data.candidates?.[0]?.content?.parts?.map((part) => part.text ?? "").join("").trim() ?? ""
  );
}
