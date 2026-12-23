"use client";

import { Capacitor } from "@capacitor/core";
import { StatusBar, Style } from "@capacitor/status-bar";

/**
 * Status bar theming (#1): the bar takes the page colour so it blends into the
 * app instead of sitting as a black strip. `light` means the background is
 * light, so the icons switch to dark.
 */
export async function applyStatusBar(color: string, light = false): Promise<void> {
  // The gradient layer under the bar reads this colour (#1).
  if (typeof document !== "undefined") {
    document.documentElement.style.setProperty("--status-top", color);
  }
  if (!Capacitor.isNativePlatform() || !Capacitor.isPluginAvailable("StatusBar")) return;
  try {
    // Overlay so the WebView draws the page gradient under the bar.
    await StatusBar.setOverlaysWebView({ overlay: true });
    await StatusBar.setBackgroundColor({ color: "#00000000" });
    await StatusBar.setStyle({ style: light ? Style.Light : Style.Dark });
  } catch {
    // Older Android versions can refuse overlay: fall back to a solid colour.
    try {
      await StatusBar.setOverlaysWebView({ overlay: false });
      await StatusBar.setBackgroundColor({ color });
      await StatusBar.setStyle({ style: light ? Style.Light : Style.Dark });
    } catch {
      // The app still works without status-bar theming.
    }
  }
}
