"use client";

import { Capacitor } from "@capacitor/core";
import { AppUpdate, type AppUpdateInfo } from "@capawesome/capacitor-app-update";

/**
 * Store-check based updates. Capacitor apps cannot self-update: this only
 * reports whether the store has a newer version and can open the store page.
 */

export function appUpdateAvailable(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.isPluginAvailable("AppUpdate");
}

export async function checkForUpdate(): Promise<AppUpdateInfo | null> {
  if (!appUpdateAvailable()) return null;
  try {
    return await AppUpdate.getAppUpdateInfo();
  } catch {
    // Sideloaded builds have no store entry - not an error worth a banner.
    return null;
  }
}

export async function openStore(): Promise<void> {
  if (!appUpdateAvailable()) return;
  await AppUpdate.openAppStore();
}
