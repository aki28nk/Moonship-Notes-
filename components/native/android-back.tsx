"use client";

import { App } from "@capacitor/app";
import { Capacitor } from "@capacitor/core";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";

/**
 * Android hardware/gesture back (#15): navigate back inside the app instead of
 * closing it, and only leave the app from the dashboard root.
 */
export function AndroidBack() {
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    let disposed = false;
    let handle: { remove: () => Promise<void> } | null = null;

    void App.addListener("backButton", ({ canGoBack }) => {
      if (pathname !== "/" && (canGoBack || window.history.length > 1)) {
        router.back();
        return;
      }
      void App.exitApp();
    }).then((listener) => {
      if (disposed) void listener.remove();
      else handle = listener;
    });

    return () => {
      disposed = true;
      if (handle) void handle.remove();
    };
  }, [pathname, router]);

  return null;
}
