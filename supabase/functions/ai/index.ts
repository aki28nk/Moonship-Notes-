// Supabase Edge Function: `ai`
//
// Holds the model provider key (Supabase secrets) and speaks to any
// OpenAI-compatible endpoint. Deploy:
//   supabase functions deploy ai
//   supabase secrets set AI_BASE_URL=... AI_API_KEY=... AI_MODEL=...
//
// The app calls it through lib/ai.ts; no key ever reaches the APK.

import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

type AiAction = "summarize" | "title" | "categorize";

interface AiRequest {
  action: AiAction;
  text: string;
  categories?: string[];
}

const MAX_INPUT = 12_000;

function promptFor({ action, text, categories }: AiRequest): { system: string; user: string } {
  switch (action) {
    case "summarize":
      return {
        system: "You summarize notes. Reply with 1-2 plain sentences, no markdown, no preamble.",
        user: text,
      };
    case "title":
      return {
        system: "You title notes. Reply with a short title (max 6 words), no quotes, no period.",
        user: text,
      };
    case "categorize":
      return {
        system:
          `You classify notes into exactly one of these categories: ${(categories ?? []).join(", ")}. ` +
          "Reply with the category name only, or NONE if nothing fits.",
        user: text,
      };
  }
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const baseUrl = Deno.env.get("AI_BASE_URL");
  const apiKey = Deno.env.get("AI_API_KEY");
  const model = Deno.env.get("AI_MODEL");
  if (!baseUrl || !apiKey || !model) return json({ error: "AI is not configured" }, 503);

  // Only signed-in app users may spend the AI budget.
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const authorization = request.headers.get("Authorization") ?? "";
  if (!supabaseUrl || !anonKey) return json({ error: "AI is not configured" }, 503);
  const authClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false },
  });
  const { data: userData, error: userError } = await authClient.auth.getUser();
  if (userError || !userData.user) return json({ error: "Unauthorized" }, 401);

  let body: AiRequest;
  try {
    body = (await request.json()) as AiRequest;
  } catch {
    return json({ error: "Invalid JSON" }, 400);
  }
  if (!body?.text?.trim() || !["summarize", "title", "categorize"].includes(body.action)) {
    return json({ error: "Invalid request" }, 400);
  }

  const { system, user } = promptFor({ ...body, text: body.text.slice(0, MAX_INPUT) });

  const upstream = await fetch(`${baseUrl.replace(/\/$/, "")}/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model,
      temperature: 0.2,
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
    }),
  });

  if (!upstream.ok) {
    const detail = (await upstream.text()).slice(0, 300);
    return json({ error: `Model request failed (${upstream.status})`, detail }, 502);
  }

  const payload = (await upstream.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const text = (payload.choices?.[0]?.message?.content ?? "").trim();
  if (!text) return json({ error: "Model returned no text" }, 502);

  if (body.action === "categorize") {
    const match = (body.categories ?? []).find((name) => name.toLowerCase() === text.toLowerCase());
    return json({ text, category: match ?? null });
  }
  return json({ text });
});

function json(value: unknown, status = 200): Response {
  return new Response(JSON.stringify(value), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
