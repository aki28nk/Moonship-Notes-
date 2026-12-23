"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { completeOAuthReturn } from "@/lib/supabase/auth";

/** Web return URL for Google sign-in: exchanges ?code= for a session. */
function CallbackInner() {
  const params = useSearchParams();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      try {
        const done = await completeOAuthReturn(window.location.href);
        if (cancelled) return;
        router.replace(done ? "/" : "/welcome");
      } catch (caught) {
        if (!cancelled) setError(caught instanceof Error ? caught.message : "Sign-in failed");
      }
    };
    void run();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params]);

  return (
    <main className="dot-grid grid min-h-dvh place-items-center bg-canvas px-6 text-center text-chalk">
      <div>
        <p className="text-3xl" aria-hidden>
          {error ? "⚠️" : "🌙"}
        </p>
        <h1 className="mt-3 text-xl font-semibold">{error ? "Sign-in failed" : "Finishing sign-in…"}</h1>
        {error ? (
          <>
            <p className="mt-1 text-sm text-muted">{error}</p>
            <button
              type="button"
              onClick={() => router.replace("/welcome")}
              className="mt-4 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-black"
            >
              Back to sign in
            </button>
          </>
        ) : null}
      </div>
    </main>
  );
}

export default function AuthCallbackPage() {
  return (
    <Suspense fallback={null}>
      <CallbackInner />
    </Suspense>
  );
}
