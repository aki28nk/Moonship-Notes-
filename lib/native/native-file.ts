"use client";

import { Capacitor } from "@capacitor/core";
import { MoonshipUpdater } from "@/lib/native/app-update";

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      resolve(result.split(",")[1] ?? "");
    };
    reader.onerror = () => reject(reader.error ?? new Error("Could not read the file"));
    reader.readAsDataURL(blob);
  });
}

/**
 * Hands an exported file to the OS: Android's share sheet in the APK (the user
 * chooses where it goes - Drive, Files, chat), a normal download in a browser.
 */
export async function shareBlob(
  blob: Blob,
  fileName: string,
  mimeType: string,
): Promise<"shared" | "downloaded"> {
  if (Capacitor.isNativePlatform() && Capacitor.isPluginAvailable("MoonshipUpdater")) {
    const base64 = await blobToBase64(blob);
    await MoonshipUpdater.shareFile({ fileName, mimeType, base64 });
    return "shared";
  }
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
  return "downloaded";
}
