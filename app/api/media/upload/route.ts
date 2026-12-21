import { currentUser } from "@/lib/server/auth";
import { crossOrigin, fail, json } from "@/lib/server/http";
import { saveUpload } from "@/lib/server/media";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (crossOrigin(request)) return fail(403, "Cross-origin request blocked");
  const me = await currentUser();
  if (!me) return fail(401, "Not signed in");

  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  const kind = form?.get("kind") === "audio" ? "audio" : "image";
  if (!(file instanceof File)) return fail(400, "Attach a file");

  try {
    const url = await saveUpload(file, kind);
    return json({ url }, 201);
  } catch (error) {
    return fail(400, error instanceof Error ? error.message : "Upload failed");
  }
}
