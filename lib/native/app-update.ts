"use client";

import { Capacitor } from "@capacitor/core";
import { AppUpdate, AppUpdateAvailability, type AppUpdateInfo } from "@capawesome/capacitor-app-update";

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

export interface UpdateCheck {
  /** A newer version is published in the store. */
  available: boolean;
  currentVersion?: string;
  availableVersion?: string;
}

/**
 * Convenience wrapper for the settings page: null when the check can't run
 * (web build, sideloaded APK without a store entry, network error).
 */
export async function checkUpdateStatus(): Promise<UpdateCheck | null> {
  const info = await checkForUpdate();
  if (!info) return null;
  return {
    available: info.updateAvailability === AppUpdateAvailability.UPDATE_AVAILABLE,
    currentVersion: info.currentVersionName,
    availableVersion: info.availableVersionName,
  };
}
