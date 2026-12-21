import { readFile } from "node:fs/promises";
import path from "node:path";
import { UPLOAD_DIR } from "@/lib/server/db";
import { fail } from "@/lib/server/http";
import { mimeForName } from "@/lib/server/media";

export const runtime = "nodejs";

export async function GET(_request: Request, context: { params: Promise<{ name: string }> }) {
  const { name } = await context.params;
  const safe = path.basename(name);
  if (safe !== name || !/^[a-zA-Z0-9._-]+$/.test(safe)) return fail(400, "Invalid file name");

  try {
    const bytes = await readFile(path.join(UPLOAD_DIR, safe));
    return new Response(new Uint8Array(bytes), {
      headers: {
        "content-type": mimeForName(safe),
        "cache-control": "public, max-age=31536000, immutable",
        "x-content-type-options": "nosniff",
      },
    });
  } catch {
    return fail(404, "File not found");
  }
}
