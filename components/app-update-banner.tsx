"use client";

import { useEffect, useState } from "react";
import { AppUpdateAvailability } from "@capawesome/capacitor-app-update";
import { checkForUpdate, openStore } from "@/lib/native/app-update";

/**
 * Store-check update banner. There is no silent self-update for a Capacitor
 * app, so the honest UX is "a newer version exists" plus a link to the store.
 */
export function AppUpdateBanner() {
  const [version, setVersion] = useState<string | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void checkForUpdate().then((info) => {
      if (cancelled || info?.updateAvailability !== AppUpdateAvailability.UPDATE_AVAILABLE) return;
      setVersion(info.availableVersionName ?? "a new version");
    });
    return () => {
      cancelled = true;
    };
  }, []);

  if (!version || dismissed) return null;

  return (
    <div className="fixed inset-x-3 bottom-3 z-40 flex items-center gap-3 rounded-full border border-hairline bg-[#161618]/95 px-4 py-2.5 text-xs text-white shadow-sheet backdrop-blur">
      <span className="flex-1">Moonship Notes {version} is available.</span>
      <button
        type="button"
        onClick={() => void openStore()}
        className="rounded-full bg-white px-3 py-1.5 font-semibold text-black"
      >
        Update
      </button>
      <button type="button" onClick={() => setDismissed(true)} className="text-muted" aria-label="Dismiss update">
        Later
      </button>
    </div>
  );
}
