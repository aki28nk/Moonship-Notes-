import { NextResponse } from "next/server";

export const json = <T>(data: T, status = 200): NextResponse =>
  NextResponse.json(data, { status });

export const fail = (status: number, message: string): NextResponse =>
  NextResponse.json({ error: message }, { status });

export async function readJson<T>(request: Request): Promise<T | null> {
  try {
    return (await request.json()) as T;
  } catch {
    return null;
  }
}

/**
 * Cookie auth needs CSRF care: reject state-changing requests whose Origin
 * names another host. Non-browser clients that send no Origin are allowed
 * (they cannot be tricked into attaching the user's cookie).
 */
export function crossOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  try {
    return new URL(origin).host !== host;
  } catch {
    return true;
  }
}

export const isEmail = (value: unknown): value is string =>
  typeof value === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim()) && value.length <= 254;
