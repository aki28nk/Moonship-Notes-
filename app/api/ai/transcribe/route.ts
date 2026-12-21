import { AiUnavailableError, transcribeAudio } from "@/lib/server/ai";
import { currentUser } from "@/lib/server/auth";
import { crossOrigin, fail, json } from "@/lib/server/http";

export const runtime = "nodejs";
export const maxDuration = 120;

export async function POST(request: Request) {
  if (crossOrigin(request)) return fail(403, "Cross-origin request blocked");
  const me = await currentUser();
  if (!me) return fail(401, "Not signed in");

  const form = await request.formData().catch(() => null);
  const audio = form?.get("audio");
  if (!(audio instanceof File)) return fail(400, "Attach an audio recording");
  if (audio.size > 25 * 1024 * 1024) return fail(413, "Recording is larger than 25 MB");

  try {
    const result = await transcribeAudio(audio, audio.name || "voice-note.webm");
    return json(result);
  } catch (error) {
    if (error instanceof AiUnavailableError) return fail(503, error.message);
    return fail(502, error instanceof Error ? error.message : "Transcription failed");
  }
}
