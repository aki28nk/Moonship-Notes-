"use client";

import { directAiConfigured, runGeminiDirect } from "./ai-direct";
import { getSupabaseClient, isSupabaseConfigured } from "./supabase/client";

/**
 * Client for the `ai` Supabase Edge Function. The model provider key lives in
 * Supabase secrets - never in this bundle - and the model name is an env value
 * on the function so it can be swapped without rebuilding the app.
 */

export type AiAction = "summarize" | "title" | "categorize";

export interface AiRequest {
  action: AiAction;
  text: string;
  /** Candidate category names, for `categorize`. */
  categories?: string[];
}

export interface AiResult {
  text: string;
  /** Chosen category for `categorize`, null when nothing fits. */
  category?: string | null;
}

export class AiUnavailableError extends Error {
  code = "AI_UNAVAILABLE" as const;
  constructor(message = "AI is not configured on this device") {
    super(message);
    this.name = "AiUnavailableError";
  }
}

/**
 * AI needs either a Supabase backend (edge function) or a build-time Gemini
 * key for the direct calls the APK uses.
 */
export function aiConfigured(): boolean {
  return isSupabaseConfigured() || directAiConfigured();
}

export async function runAi(request: AiRequest): Promise<AiResult> {
  const client = getSupabaseClient();
  if (client) {
    const { data: sessionData } = await client.auth.getSession();
    if (sessionData.session) {
      const { data, error } = await client.functions.invoke<AiResult>("ai", { body: request });
      if (error) throw new Error(error.message || "AI request failed");
      if (!data) throw new Error("AI returned no result");
      return data;
    }
  }
  // No backend session (the APK): go straight to Gemini.
  if (directAiConfigured()) return runGeminiDirect(request);
  throw new AiUnavailableError();
}

export const summarizeNote = (text: string) => runAi({ action: "summarize", text });
export const suggestTitle = (text: string) => runAi({ action: "title", text });
export const suggestCategory = (text: string, categories: string[]) =>
  runAi({ action: "categorize", text, categories });
