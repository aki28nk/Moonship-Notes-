import { currentUser } from "@/lib/server/auth";
import { crossOrigin, fail, json, readJson } from "@/lib/server/http";
import { noteAccess } from "@/lib/server/notes";
import type { Presence } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const COLORS = ["#E67550", "#9EC5E5", "#B8E068", "#F8D856", "#C9A7E8"];
const TTL_MS = 30_000;
const colorFor = (id: string): string => {
  let hash = 0;
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return COLORS[hash % COLORS.length];
};

type Registry = Map<string, Map<string, Presence>>;
const registry: Registry = ((globalThis as typeof globalThis & { __moonshipPresence?: Registry })
  .__moonshipPresence ??= new Map());

const activeIn = (noteId: string): Presence[] => {
  const room = registry.get(noteId);
  if (!room) return [];
  const cutoff = Date.now() - TTL_MS;
  for (const [userId, entry] of room) {
    if (entry.updated_at < cutoff) room.delete(userId);
  }
  return [...room.values()];
};

/** Heartbeat: which block this user is editing. */
export async function POST(request: Request) {
  if (crossOrigin(request)) return fail(403, "Cross-origin request blocked");
  const me = await currentUser();
  if (!me) return fail(401, "Not signed in");
  const body = await readJson<{ noteId?: string; blockId?: string | null }>(request);
  if (!body?.noteId || !noteAccess(body.noteId, me.id)) return fail(404, "Note not found");

  const room = registry.get(body.noteId) ?? new Map<string, Presence>();
  room.set(me.id, {
    user_id: me.id,
    full_name: me.full_name,
    avatar_color: colorFor(me.id),
    block_id: typeof body.blockId === "string" ? body.blockId.slice(0, 120) : null,
    updated_at: Date.now(),
  });
  registry.set(body.noteId, room);
  return json({ users: activeIn(body.noteId) });
}

/** SSE stream of everyone currently in the note (self included; the client filters). */
export async function GET(request: Request) {
  const me = await currentUser();
  if (!me) return fail(401, "Not signed in");
  const noteId = new URL(request.url).searchParams.get("noteId");
  if (!noteId || !noteAccess(noteId, me.id)) return fail(404, "Note not found");

  const encoder = new TextEncoder();
  let timer: ReturnType<typeof setInterval> | null = null;
  let closed = false;

  const stream = new ReadableStream({
    start(controller) {
      const send = () => {
        if (closed) return;
        try {
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify({ users: activeIn(noteId) })}\n\n`),
          );
        } catch {
          cleanup();
        }
      };
      const cleanup = () => {
        if (closed) return;
        closed = true;
        if (timer) clearInterval(timer);
        try {
          controller.close();
        } catch {
          /* already closed */
        }
      };
      send();
      timer = setInterval(send, 4000);
      request.signal.addEventListener("abort", cleanup);
    },
    cancel() {
      closed = true;
      if (timer) clearInterval(timer);
    },
  });

  return new Response(stream, {
    headers: {
      "content-type": "text/event-stream; charset=utf-8",
      "cache-control": "no-cache, no-transform",
      connection: "keep-alive",
      "x-accel-buffering": "no",
    },
  });
}
