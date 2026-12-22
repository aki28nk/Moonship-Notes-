"use client";

import { Capacitor } from "@capacitor/core";
import { SpeechRecognition } from "@capacitor-community/speech-recognition";

/**
 * Native speech-to-text bridge. The Android WebView has no browser
 * SpeechRecognition, so voice capture is only actually transcribed when this
 * Capacitor plugin is available.
 */

export function nativeSpeechAvailable(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.isPluginAvailable("SpeechRecognition");
}

export interface SpeechSession {
  stop: () => Promise<void>;
}

export interface SpeechHandlers {
  /** `final` is true for the settled utterance, false for live partial text. */
  onText: (text: string, final: boolean) => void;
  onError?: (message: string) => void;
}

export async function startNativeSpeech({ onText, onError }: SpeechHandlers): Promise<SpeechSession | null> {
  if (!nativeSpeechAvailable()) return null;

  const { available } = await SpeechRecognition.available();
  if (!available) return null;

  let permission = await SpeechRecognition.checkPermissions();
  if (permission.speechRecognition !== "granted") {
    permission = await SpeechRecognition.requestPermissions();
  }
  if (permission.speechRecognition !== "granted") {
    onError?.("Microphone permission denied. Enable it in Android settings and try again.");
    return null;
  }

  const listener = await SpeechRecognition.addListener("partialResults", (data) => {
    const text = data?.matches?.[0];
    if (text) onText(text, false);
  });

  // Follow the device locale so Hindi (or any other language) transcribes with
  // the right model instead of being forced through English.
  const language = (typeof navigator !== "undefined" && navigator.language) || "en-US";

  // With partialResults the start() promise resolves right away and the final
  // utterance arrives through it once the recognizer settles.
  void SpeechRecognition.start({ language, partialResults: true, popup: false })
    .then((result) => {
      const text = result?.matches?.[0];
      if (text) onText(text, true);
    })
    .catch((error: unknown) => {
      onError?.(error instanceof Error ? error.message : "Speech recognition failed.");
    });

  return {
    stop: async () => {
      try {
        await SpeechRecognition.stop();
      } finally {
        await listener.remove();
      }
    },
  };
}
