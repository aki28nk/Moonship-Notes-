"use client";

import { Capacitor } from "@capacitor/core";
import { StatusBar, Style } from "@capacitor/status-bar";

/**
 * Status bar theming (#1): the bar takes the page colour so it blends into the
 * app instead of sitting as a black strip. `light` means the background is
 * light, so the icons switch to dark.
 */
export async function applyStatusBar(color: string, light = false): Promise<void> {
  if (!Capacitor.isNativePlatform() || !Capacitor.isPluginAvailable("StatusBar")) return;
  try {
    await StatusBar.setOverlaysWebView({ overlay: false });
    await StatusBar.setBackgroundColor({ color });
    await StatusBar.setStyle({ style: light ? Style.Light : Style.Dark });
  } catch {
    // Older Android versions can refuse the colour: the app still works.
  }
}
