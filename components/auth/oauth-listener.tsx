"use client";

import { App } from "@capacitor/app";
import { Capacitor } from "@capacitor/core";
import type { PluginListenerHandle } from "@capacitor/core";
import { Browser } from "@capacitor/browser";
import { useEffect, useRef } from "react";
import { completeOAuthReturn, NATIVE_OAUTH_CALLBACK } from "@/lib/supabase/auth";

/**
 * Listens for the deep link Google sign-in returns through
 * (com.moonship.notes://login-callback?code=...), exchanges the code for a
 * session and reloads into the signed-in app.
 */
export function OAuthListener() {
  const handlingRef = useRef(false);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    let handle: PluginListenerHandle | null = null;
    let disposed = false;

    void (async () => {
      const listener = await App.addListener("appUrlOpen", async ({ url }) => {
        if (!url.startsWith(NATIVE_OAUTH_CALLBACK) || handlingRef.current) return;
        handlingRef.current = true;
        try {
          await Browser.close().catch(() => {});
          const done = await completeOAuthReturn(url);
          if (done) window.location.assign("/");
        } catch {
          // A failed exchange leaves the user signed out; they can retry.
        } finally {
          handlingRef.current = false;
        }
      });
      if (disposed) void listener.remove();
      else handle = listener;
    })();

    return () => {
      disposed = true;
      void handle?.remove();
    };
  }, []);

  return null;
}
