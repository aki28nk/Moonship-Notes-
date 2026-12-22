"use client";

import { Capacitor } from "@capacitor/core";
import { Haptics, ImpactStyle, NotificationType } from "@capacitor/haptics";

/**
 * App-wide haptic feedback with a user toggle (#16, #17). Uses the native
 * Haptics plugin on device and the Vibration API as a browser fallback; the
 * preference lives in localStorage so it survives restarts.
 */

const TOGGLE_KEY = "moonship:haptics";

export function hapticsEnabled(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(TOGGLE_KEY) !== "0";
  } catch {
    return true;
  }
}

export function setHapticsEnabled(enabled: boolean): void {
  try {
    window.localStorage.setItem(TOGGLE_KEY, enabled ? "1" : "0");
  } catch {
    // Storage disabled: the toggle only lasts for this session.
  }
  window.dispatchEvent(new CustomEvent("moonship:haptics", { detail: enabled }));
}

async function fire(run: () => Promise<void>, fallbackMs: number): Promise<void> {
  if (!hapticsEnabled()) return;
  if (Capacitor.isNativePlatform() && Capacitor.isPluginAvailable("Haptics")) {
    try {
      await run();
      return;
    } catch {
      // Fall through to the vibration fallback.
    }
  }
  try {
    navigator.vibrate?.(fallbackMs);
  } catch {
    // No vibration hardware or blocked: feedback is optional.
  }
}

/** Light tap for every-day taps (buttons, filters, cards). */
export const tapHaptic = () => fire(() => Haptics.impact({ style: ImpactStyle.Light }), 8);

/** Slightly stronger confirmation for destructive or committing actions. */
export const commitHaptic = () => fire(() => Haptics.impact({ style: ImpactStyle.Medium }), 14);

/** Success/warning patterns for completed or rejected actions. */
export const successHaptic = () =>
  fire(() => Haptics.notification({ type: NotificationType.Success }), 20);

export const warningHaptic = () =>
  fire(() => Haptics.notification({ type: NotificationType.Warning }), 30);
