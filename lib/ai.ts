"use client";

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

/** AI needs a signed-in Supabase session; the local-only mode has no backend. */
export function aiConfigured(): boolean {
  return isSupabaseConfigured();
}

export async function runAi(request: AiRequest): Promise<AiResult> {
  const client = getSupabaseClient();
  if (!client) throw new AiUnavailableError();
  const { data: sessionData } = await client.auth.getSession();
  if (!sessionData.session) throw new AiUnavailableError("Sign in to use AI");

  const { data, error } = await client.functions.invoke<AiResult>("ai", { body: request });
  if (error) throw new Error(error.message || "AI request failed");
  if (!data) throw new Error("AI returned no result");
  return data;
}

export const summarizeNote = (text: string) => runAi({ action: "summarize", text });
export const suggestTitle = (text: string) => runAi({ action: "title", text });
export const suggestCategory = (text: string, categories: string[]) =>
  runAi({ action: "categorize", text, categories });
