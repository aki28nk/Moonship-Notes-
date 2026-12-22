import type { NoteType } from "../types";

/**
 * AI categorisation engine.
 *
 * When OPENAI_API_KEY or GEMINI_API_KEY is configured the note is classified
 * by the model with a strict JSON contract. Without a key the deterministic
 * keyword/block heuristic below is used - real logic over the note's own text,
 * never invented content.
 */
export interface CategorizationInput {
  title: string;
  plainText: string;
  existingCategories: string[];
  noteType?: NoteType;
  blockKinds?: string[];
}

export interface Categorization {
  categoryName: string;
  isNewCategory: boolean;
  suggestedEmoji: string;
  suggestedColor: string;
  noteType: NoteType;
  isImportant: boolean;
  confidence: number;
  shortSummary: string;
}

export class AiUnavailableError extends Error {
  code = "AI_UNAVAILABLE" as const;
  constructor(message = "No AI provider is configured. Set OPENAI_API_KEY or GEMINI_API_KEY.") {
    super(message);
    this.name = "AiUnavailableError";
  }
}

const COLORS = {
  coral: "#E67550",
  solar: "#F8D856",
  cream: "#F5EED8",
  sage: "#B8E068",
  sky: "#9EC5E5",
} as const;

interface Rule {
  name: string;
  emoji: string;
  color: string;
  keywords: string[];
}

const RULES: Rule[] = [
  {
    name: "Tasks",
    emoji: "✅",
    color: COLORS.coral,
    keywords: ["todo", "to-do", "task", "buy", "gym", "invest", "deadline", "remind", "call", "pay", "errand", "checklist"],
  },
  {
    name: "Lectures",
    emoji: "🎓",
    color: COLORS.cream,
    keywords: ["lecture", "class", "course", "study", "exam", "lesson", "chapter", "sprint", "workshop", "professor", "semester"],
  },
  {
    name: "Ideas",
    emoji: "💡",
    color: COLORS.solar,
    keywords: ["idea", "brainstorm", "concept", "what if", "inspiration", "maybe", "thought", "opportunity", "wish"],
  },
  {
    name: "Design",
    emoji: "🎨",
    color: COLORS.cream,
    keywords: ["design", "wireframe", "prototype", "figma", "palette", "typography", "layout", "ux", "ui", "brand"],
  },
  {
    name: "Meetings",
    emoji: "🗓️",
    color: COLORS.sky,
    keywords: ["meeting", "standup", "agenda", "minutes", "sync", "attendees", "kickoff", "retro"],
  },
  {
    name: "Reading",
    emoji: "📚",
    color: COLORS.sage,
    keywords: ["book", "article", "reading", "paper", "quote", "chapter", "author", "essay"],
  },
  {
    name: "Personal",
    emoji: "🏠",
    color: COLORS.sage,
    keywords: ["grocery", "recipe", "travel", "health", "workout", "journal", "family", "birthday", "home"],
  },
];

const IMPORTANT_WORDS = ["urgent", "asap", "important", "critical", "deadline", "exam", "must", "priority"];

const cleanText = (value: string): string => value.replace(/\s+/g, " ").trim();

function summarize(text: string): string {
  const clean = cleanText(text);
  if (!clean) return "";
  const sentences = clean.split(/(?<=[.!?])\s+/);
  const summary = sentences.slice(0, 2).join(" ");
  return summary.length > 200 ? `${summary.slice(0, 197)}…` : summary;
}

export function heuristicCategorize(input: CategorizationInput): Categorization {
  const haystack = `${input.title} ${input.title} ${input.plainText}`.toLowerCase();
  const scores = RULES.map((rule) => ({
    rule,
    score: rule.keywords.reduce((total, word) => total + (haystack.includes(word) ? 1 : 0), 0),
  })).sort((a, b) => b.score - a.score);

  const best = scores[0];
  const matched = best && best.score > 0 ? best : null;
  const rule = matched?.rule ?? RULES[0];

  const existing = input.existingCategories.find(
    (name) => name.toLowerCase() === rule.name.toLowerCase(),
  );
  const categoryName = existing ?? rule.name;

  let noteType: NoteType = input.noteType ?? "text";
  const hasChecklist = Boolean(input.blockKinds?.includes("checklist"));
  const titleSaysStudy = /(lecture|class|notes?|sprint|design|idea|meeting|summary|read)/i.test(input.title);
  const actionLike = /\b(todo|to-do|task|buy|gym|invest|deadline|remind|pay)\b/i.test(haystack);
  if (hasChecklist && !titleSaysStudy && (actionLike || input.plainText.length < 160)) {
    noteType = "checklist";
  } else if (input.blockKinds?.includes("image")) {
    noteType = "image";
  }

  const color =
    noteType === "checklist"
      ? COLORS.coral
      : noteType === "image"
        ? COLORS.solar
        : noteType === "voice"
          ? COLORS.sky
          : rule.color;

  const isImportant = IMPORTANT_WORDS.some((word) => haystack.includes(word));
  const confidence = matched
    ? Math.min(0.93, 0.55 + matched.score * 0.08)
    : input.plainText.trim()
      ? 0.42
      : 0.2;

  return {
    categoryName,
    isNewCategory: !existing,
    suggestedEmoji: rule.emoji,
    suggestedColor: color,
    noteType,
    isImportant,
    confidence: Number(confidence.toFixed(2)),
    shortSummary: summarize(input.plainText || input.title),
  };
}

const JSON_CONTRACT = `Return ONLY a JSON object with this exact shape:
{
  "categoryName": string,
  "isNewCategory": boolean,
  "suggestedEmoji": string,
  "suggestedColor": "#E67550" | "#F8D856" | "#F5EED8" | "#B8E068" | "#9EC5E5",
  "noteType": "text" | "checklist" | "image" | "collection" | "voice",
  "isImportant": boolean,
  "confidence": number between 0 and 1,
  "shortSummary": string (max 200 chars)
}
Colour guide: #E67550 coral for to-dos/action items, #F8D856 yellow for creative/media/ideas, #F5EED8 cream for lectures/notes, #B8E068 green for lists, #9EC5E5 blue for quick references.`;

function buildPrompt(input: CategorizationInput): string {
  return [
    "You are an intelligent note organizer. Analyze the note's title and text.",
    "Assign it to the single best matching category from the existing categories below, or propose a concise 1-2 word new category name if none fit.",
    "Determine whether the note is primarily a checklist/to-do, visual/image note, lecture/study note, or important alert, and suggest the matching pastel card colour.",
    `Existing categories: ${input.existingCategories.length ? input.existingCategories.join(", ") : "(none)"}`,
    `Title: ${input.title}`,
    `Block kinds: ${(input.blockKinds ?? []).join(", ") || input.noteType || "text"}`,
    `Text:\n${input.plainText.slice(0, 12_000)}`,
    JSON_CONTRACT,
  ].join("\n");
}

function coerceCategorization(raw: unknown, input: CategorizationInput): Categorization {
  const fallback = heuristicCategorize(input);
  if (!raw || typeof raw !== "object") return fallback;
  const value = raw as Record<string, unknown>;
  const allowedColors = Object.values(COLORS) as string[];
  const color = typeof value.suggestedColor === "string" && allowedColors.includes(value.suggestedColor)
    ? value.suggestedColor
    : fallback.suggestedColor;
  const noteType = ["text", "checklist", "image", "collection", "voice"].includes(String(value.noteType))
    ? (value.noteType as NoteType)
    : fallback.noteType;
  const categoryName =
    typeof value.categoryName === "string" && value.categoryName.trim()
      ? value.categoryName.trim().slice(0, 40)
      : fallback.categoryName;
  return {
    categoryName,
    isNewCategory:
      typeof value.isNewCategory === "boolean"
        ? value.isNewCategory
        : !input.existingCategories.some((name) => name.toLowerCase() === categoryName.toLowerCase()),
    suggestedEmoji: typeof value.suggestedEmoji === "string" ? value.suggestedEmoji.slice(0, 8) : fallback.suggestedEmoji,
    suggestedColor: color,
    noteType,
    isImportant: Boolean(value.isImportant),
    confidence: Math.min(1, Math.max(0, Number(value.confidence) || fallback.confidence)),
    shortSummary:
      typeof value.shortSummary === "string" && value.shortSummary.trim()
        ? value.shortSummary.trim().slice(0, 200)
        : fallback.shortSummary,
  };
}

async function callOpenAI(prompt: string): Promise<unknown> {
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      model: process.env.OPENAI_MODEL ?? "gpt-4o-mini",
      temperature: 0.2,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: "You organize notes and reply with JSON only." },
        { role: "user", content: prompt },
      ],
    }),
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) throw new Error(`OpenAI request failed (${response.status})`);
  const data = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = data.choices?.[0]?.message?.content;
  if (!content) throw new Error("OpenAI returned an empty response");
  return JSON.parse(content);
}

async function callGemini(prompt: string): Promise<unknown> {
  const model = process.env.GEMINI_MODEL ?? "gemini-3.5-flash-lite";
  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(process.env.GEMINI_API_KEY ?? "")}`,
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.2, responseMimeType: "application/json" },
      }),
      signal: AbortSignal.timeout(20_000),
    },
  );
  if (!response.ok) throw new Error(`Gemini request failed (${response.status})`);
  const data = (await response.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const content = data.candidates?.[0]?.content?.parts?.map((part) => part.text ?? "").join("");
  if (!content) throw new Error("Gemini returned an empty response");
  return JSON.parse(content);
}

export function aiProvider(): "openai" | "gemini" | "heuristic" {
  if (process.env.OPENAI_API_KEY) return "openai";
  if (process.env.GEMINI_API_KEY) return "gemini";
  return "heuristic";
}

export async function categorize(input: CategorizationInput): Promise<Categorization> {
  const provider = aiProvider();
  if (provider === "heuristic") return heuristicCategorize(input);
  try {
    const raw = provider === "openai" ? await callOpenAI(buildPrompt(input)) : await callGemini(buildPrompt(input));
    return coerceCategorization(raw, input);
  } catch (error) {
    console.warn("[ai] categorisation provider failed, using heuristic", error);
    return heuristicCategorize(input);
  }
}

// ---- transcription --------------------------------------------------------

export interface Transcription {
  text: string;
  title: string;
  provider: "openai" | "gemini";
}

export async function transcribeAudio(
  audio: Blob,
  filename: string,
): Promise<Transcription> {
  if (process.env.OPENAI_API_KEY) {
    const form = new FormData();
    form.append("file", audio, filename);
    form.append("model", process.env.OPENAI_TRANSCRIBE_MODEL ?? "whisper-1");
    form.append("response_format", "json");
    const response = await fetch("https://api.openai.com/v1/audio/transcriptions", {
      method: "POST",
      headers: { authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
      body: form,
      signal: AbortSignal.timeout(60_000),
    });
    if (!response.ok) throw new Error(`Transcription failed (${response.status})`);
    const data = (await response.json()) as { text?: string };
    return { text: data.text?.trim() ?? "", title: titleFromText(data.text ?? ""), provider: "openai" };
  }

  if (process.env.GEMINI_API_KEY) {
    const model = process.env.GEMINI_MODEL ?? "gemini-3.5-flash-lite";
    const base64 = Buffer.from(await audio.arrayBuffer()).toString("base64");
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(process.env.GEMINI_API_KEY)}`,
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
    if (!response.ok) throw new Error(`Transcription failed (${response.status})`);
    const data = (await response.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const text = data.candidates?.[0]?.content?.parts?.map((part) => part.text ?? "").join("").trim() ?? "";
    return { text, title: titleFromText(text), provider: "gemini" };
  }

  throw new AiUnavailableError();
}

function titleFromText(text: string): string {
  const clean = cleanText(text);
  if (!clean) return "Voice note";
  const first = clean.split(/(?<=[.!?])\s+/)[0] ?? clean;
  return first.length > 60 ? `${first.slice(0, 57)}…` : first;
}
