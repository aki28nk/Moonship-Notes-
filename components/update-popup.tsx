"use client";

import { App } from "@capacitor/app";
import { Capacitor, type PluginListenerHandle } from "@capacitor/core";
import {
  ArrowDownToLine,
  Check,
  PackageCheck,
  RefreshCw,
  ShieldAlert,
  TriangleAlert,
  X,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import {
  UPDATE_CHECK_EVENT,
  addDownloadProgressListener,
  cancelNativeUpdate,
  checkForUpdate,
  checkInstallPermission,
  clearDismissedVersion,
  dismissVersion,
  getDismissedVersion,
  installDownloadedUpdate,
  isNativeUpdaterAvailable,
  openInstallSettings,
  startNativeUpdate,
  updateFileName,
  type DownloadProgress,
  type UpdateRelease,
} from "@/lib/native/app-update";

/**
 * Auto-update popup. Checks GitHub Releases on launch, shows an update card
 * with a glowing ring + spiral animation, downloads the APK through the
 * MoonshipUpdater native plugin and hands it to Android's package installer.
 */

const AUTO_CHECK_DELAY_MS = 1100;
const AUTO_RECHECK_MS = 6 * 60 * 60 * 1000;
const RING_RADIUS = 62;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

interface UpdateInfo {
  currentVersion: string;
  release: UpdateRelease;
}

type PopupState =
  | { kind: "closed" }
  | { kind: "checking" }
  | { kind: "available"; update: UpdateInfo }
  | {
      kind: "downloading";
      update: UpdateInfo;
      progress: number;
      downloaded: number;
      total: number;
    }
  | { kind: "permission"; update: UpdateInfo; fileName: string }
  | { kind: "installer"; update: UpdateInfo; fileName: string | null; web: boolean }
  | { kind: "error"; message: string; update: UpdateInfo | null; manual: boolean }
  | { kind: "latest"; currentVersion: string; latestVersion: string };

function buildSpiralPath(): string {
  const points: string[] = [];
  const steps = 96;
  const turns = 2.75;
  const startRadius = 6;
  const endRadius = 44;
  for (let index = 0; index <= steps; index += 1) {
    const t = index / steps;
    const angle = -Math.PI / 2 + t * turns * Math.PI * 2;
    const radius = startRadius + (endRadius - startRadius) * t;
    const x = 80 + radius * Math.cos(angle);
    const y = 80 + radius * Math.sin(angle);
    points.push(`${index === 0 ? "M" : "L"}${x.toFixed(2)} ${y.toFixed(2)}`);
  }
  return points.join(" ");
}

const SPIRAL_PATH = buildSpiralPath();

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 MB";
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function releaseHighlights(notes: string): string[] {
  const clean = (line: string) =>
    line
      .replace(/^\s*(?:[-*•]|\d+[.)])\s+/, "")
      .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
      .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
      .replace(/[*_`~]/g, "")
      .trim();

  const lines = notes
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const bullets = lines
    .filter((line) => /^([-*•]|\d+[.)])\s+/.test(line))
    .map(clean)
    .filter(Boolean);
  const pool =
    bullets.length > 0
      ? bullets
      : lines
          .filter(
            (line) =>
              !line.startsWith("#") &&
              !/^([-*_])\1{2,}$/.test(line) &&
              !line.startsWith("```") &&
              !line.startsWith("|"),
          )
          .map(clean)
          .filter(Boolean);
  return pool.slice(0, 4);
}

function friendlyDownloadError(message?: string): string {
  if (!message) return "Something went wrong while downloading the update. Please try again.";
  if (/resolve host|timeout|timed out|connect|network|ssl|offline/i.test(message)) {
    return "Couldn't reach GitHub. Check your internet connection and try again.";
  }
  if (/stopped early|stopped before/i.test(message)) {
    return "The download stopped before it finished. Please try again.";
  }
  if (/no space|space left|enospc/i.test(message)) {
    return "There isn't enough free space to save the update.";
  }
  return message;
}

function RingArc({
  mode,
  dashOffset,
}: {
  mode: "spin" | "determinate";
  dashOffset: number;
}) {
  if (mode === "spin") {
    return (
      <>
        <g className="update-ring-spin">
          <circle
            cx="80"
            cy="80"
            r={RING_RADIUS}
            fill="none"
            stroke="url(#update-ring-gradient)"
            strokeWidth="9"
            strokeLinecap="round"
            strokeDasharray={`${RING_CIRCUMFERENCE * 0.34} ${RING_CIRCUMFERENCE}`}
          />
        </g>
        <g className="update-ring-spin-reverse">
          <circle
            cx="80"
            cy="80"
            r={RING_RADIUS}
            fill="none"
            stroke="url(#update-ring-gradient)"
            strokeWidth="9"
            strokeLinecap="round"
            strokeDasharray={`${RING_CIRCUMFERENCE * 0.13} ${RING_CIRCUMFERENCE * 0.87}`}
            opacity="0.6"
          />
        </g>
      </>
    );
  }
  return (
    <circle
      cx="80"
      cy="80"
      r={RING_RADIUS}
      fill="none"
      stroke="url(#update-ring-gradient)"
      strokeWidth="9"
      strokeLinecap="round"
      strokeDasharray={RING_CIRCUMFERENCE}
      strokeDashoffset={dashOffset}
      transform="rotate(-90 80 80)"
      className="update-progress-arc"
    />
  );
}

function UpdateRing({
  mode,
  progress,
  center,
}: {
  mode: "spin" | "determinate";
  progress: number;
  center: ReactNode;
}) {
  const clamped = Math.max(0, Math.min(100, progress));
  const dashOffset = RING_CIRCUMFERENCE * (1 - clamped / 100);

  return (
    <div className="relative mx-auto grid size-[156px] place-items-center" aria-hidden>
      <div className="update-aura absolute inset-[20px] rounded-full" />
      <svg viewBox="0 0 160 160" className="relative size-[156px] overflow-visible">
        <defs>
          <linearGradient id="update-ring-gradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#67E8F9" />
            <stop offset="36%" stopColor="#8B5CF6" />
            <stop offset="72%" stopColor="#F472B6" />
            <stop offset="100%" stopColor="#FBBF24" />
          </linearGradient>
          <radialGradient id="update-core-fill" cx="50%" cy="35%" r="75%">
            <stop offset="0%" stopColor="#26262F" />
            <stop offset="100%" stopColor="#0B0B10" />
          </radialGradient>
          <filter id="update-soft-glow" x="-60%" y="-60%" width="220%" height="220%">
            <feGaussianBlur stdDeviation="3.4" />
          </filter>
          <filter id="update-spiral-glow" x="-60%" y="-60%" width="220%" height="220%">
            <feGaussianBlur stdDeviation="2.2" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* dim track */}
        <circle
          cx="80"
          cy="80"
          r={RING_RADIUS}
          fill="none"
          stroke="rgba(255,255,255,0.07)"
          strokeWidth="9"
        />

        {/* warm glow copy of the animated arcs */}
        <g filter="url(#update-soft-glow)" opacity="0.8">
          <RingArc mode={mode} dashOffset={dashOffset} />
        </g>
        <RingArc mode={mode} dashOffset={dashOffset} />

        {/* orbiting light speck */}
        <g className="update-orbit-spin">
          <circle cx="80" cy="18" r="2.8" fill="#FFFFFF" filter="url(#update-soft-glow)" />
          <circle cx="80" cy="18" r="1.7" fill="#FFFFFF" />
        </g>

        {/* glowing spiral */}
        <g className="update-spiral-orbit">
          <g filter="url(#update-soft-glow)" opacity="0.85">
            <path
              d={SPIRAL_PATH}
              pathLength={360}
              fill="none"
              stroke="url(#update-ring-gradient)"
              strokeWidth="3"
              strokeLinecap="round"
              className="update-spiral-trail"
            />
          </g>
          <path
            d={SPIRAL_PATH}
            pathLength={360}
            fill="none"
            stroke="url(#update-ring-gradient)"
            strokeWidth="2.4"
            strokeLinecap="round"
            className="update-spiral-trail"
            filter="url(#update-spiral-glow)"
          />
        </g>

        {/* core disc */}
        <circle
          cx="80"
          cy="80"
          r="27"
          fill="url(#update-core-fill)"
          stroke="rgba(255,255,255,0.10)"
          strokeWidth="1"
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-white">{center}</div>
    </div>
  );
}

function PrimaryButton({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full rounded-full bg-gradient-to-r from-[#67E8F9] via-[#A78BFA] to-[#F9A8D4] px-5 py-3 text-sm font-bold text-[#0B0B10] shadow-[0_10px_30px_-10px_rgba(139,92,246,0.8)] transition active:scale-[0.98]"
    >
      {children}
    </button>
  );
}

function SecondaryButton({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full rounded-full border border-white/10 bg-white/[0.06] px-5 py-3 text-sm font-medium text-white/85 transition hover:bg-white/[0.1] active:scale-[0.98]"
    >
      {children}
    </button>
  );
}

function GhostButton({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full rounded-full px-4 py-2 text-[13px] font-medium text-white/55 transition hover:text-white active:scale-[0.98]"
    >
      {children}
    </button>
  );
}

export function UpdatePopup() {
  const [state, setState] = useState<PopupState>({ kind: "closed" });
  const stateRef = useRef<PopupState>(state);
  stateRef.current = state;

  const mountedRef = useRef(true);
  const checkInFlightRef = useRef<Promise<void> | null>(null);
  const checkTokenRef = useRef(0);
  const manualQueuedRef = useRef(false);
  const progressHandleRef = useRef<PluginListenerHandle | null>(null);
  const lastAutoCheckRef = useRef(0);
  const runCheckRef = useRef<(manual: boolean) => Promise<void>>(async () => {});
  const tryInstallAgainRef = useRef<() => Promise<void>>(async () => {});

  const runCheck = useCallback(async (manual: boolean): Promise<void> => {
    if (checkInFlightRef.current) {
      if (manual) {
        manualQueuedRef.current = true;
        setState({ kind: "checking" });
      }
      return checkInFlightRef.current;
    }
    if (manual) setState({ kind: "checking" });
    lastAutoCheckRef.current = Date.now();
    checkTokenRef.current += 1;
    const token = checkTokenRef.current;

    const task = (async () => {
      try {
        const result = await checkForUpdate({ force: manual });
        if (!mountedRef.current || token !== checkTokenRef.current) return;
        if (result.status === "available") {
          const dismissed = getDismissedVersion();
          if (manual || dismissed !== result.release.version) {
            setState({
              kind: "available",
              update: { currentVersion: result.currentVersion, release: result.release },
            });
          } else {
            setState((previous) => (previous.kind === "checking" ? { kind: "closed" } : previous));
          }
        } else if (result.status === "latest") {
          if (manual) {
            setState({
              kind: "latest",
              currentVersion: result.currentVersion,
              latestVersion: result.latestVersion,
            });
          } else {
            setState((previous) => (previous.kind === "checking" ? { kind: "closed" } : previous));
          }
        } else if (manual) {
          setState({ kind: "error", message: result.message, update: null, manual: true });
        } else {
          setState((previous) => (previous.kind === "checking" ? { kind: "closed" } : previous));
        }
      } catch {
        if (mountedRef.current && manual) {
          setState({
            kind: "error",
            message: "Couldn't check for updates. Check your internet connection and try again.",
            update: null,
            manual: true,
          });
        }
      } finally {
        checkInFlightRef.current = null;
        if (manualQueuedRef.current) {
          manualQueuedRef.current = false;
          void runCheckRef.current(true);
        }
      }
    })();

    checkInFlightRef.current = task;
    return task;
  }, []);
  runCheckRef.current = runCheck;

  const startDownload = useCallback(async (update: UpdateInfo) => {
    const release = update.release;
    if (!release.assetUrl) {
      setState({
        kind: "error",
        message: "This release doesn't include an APK yet. Please try again soon.",
        update,
        manual: false,
      });
      return;
    }

    clearDismissedVersion();

    if (!isNativeUpdaterAvailable()) {
      // Web runtime: hand the APK link to the browser instead of the native installer.
      const opened = window.open(release.assetUrl, "_blank", "noopener,noreferrer");
      if (!opened) window.location.assign(release.assetUrl);
      setState({ kind: "installer", update, fileName: null, web: true });
      return;
    }

    const fileName = updateFileName(release.version);
    setState({
      kind: "downloading",
      update,
      progress: 0,
      downloaded: 0,
      total: release.assetSize ?? 0,
    });

    try {
      const handle = await addDownloadProgressListener((data: DownloadProgress) => {
        if (!mountedRef.current) return;
        setState((previous) => {
          if (previous.kind !== "downloading") return previous;
          const total = data.total > 0 ? data.total : previous.total;
          const progress =
            data.progress >= 0
              ? data.progress
              : total > 0
                ? Math.round((data.downloaded / total) * 100)
                : previous.progress;
          return {
            ...previous,
            progress: Math.min(100, Math.max(0, progress)),
            downloaded: data.downloaded,
            total,
          };
        });
      });
      progressHandleRef.current = handle;
      const result = await startNativeUpdate(release.assetUrl, fileName);
      await handle.remove().catch(() => {});
      progressHandleRef.current = null;
      if (!mountedRef.current) return;
      if (result.needsPermission) {
        setState({ kind: "permission", update, fileName });
      } else {
        setState({ kind: "installer", update, fileName, web: false });
      }
    } catch (error) {
      await progressHandleRef.current?.remove().catch(() => {});
      progressHandleRef.current = null;
      if (!mountedRef.current) return;
      const failure = error as { code?: string; message?: string };
      if (failure?.code === "CANCELLED") {
        setState({ kind: "closed" });
        return;
      }
      setState({
        kind: "error",
        message: friendlyDownloadError(failure?.message),
        update,
        manual: false,
      });
    }
  }, []);

  const cancelDownload = useCallback(() => {
    void cancelNativeUpdate().catch(() => {});
  }, []);

  const tryInstallAgain = useCallback(async () => {
    const current = stateRef.current;
    if (current.kind !== "permission" && current.kind !== "installer") return;
    const { update, fileName } = current;
    if (!fileName) return;
    try {
      const granted = await checkInstallPermission();
      if (!mountedRef.current) return;
      if (!granted) {
        setState({ kind: "permission", update, fileName });
        return;
      }
      const result = await installDownloadedUpdate(fileName);
      if (!mountedRef.current) return;
      if (result.needsPermission) {
        setState({ kind: "permission", update, fileName });
      } else {
        setState({ kind: "installer", update, fileName, web: false });
      }
    } catch (error) {
      if (!mountedRef.current) return;
      setState({
        kind: "error",
        message: friendlyDownloadError((error as { message?: string })?.message),
        update,
        manual: false,
      });
    }
  }, []);
  tryInstallAgainRef.current = tryInstallAgain;

  const openSettings = useCallback(async () => {
    try {
      const result = await openInstallSettings();
      if (result?.granted) await tryInstallAgainRef.current();
    } catch {
      // Stay on the permission step; the user can try again.
    }
  }, []);

  const closePopup = useCallback((remember: boolean) => {
    const current = stateRef.current;
    if (current.kind === "downloading") return;
    if (current.kind === "checking") {
      // A check is still running: ignore its result so closing really closes.
      checkTokenRef.current += 1;
      manualQueuedRef.current = false;
    }
    if (remember && current.kind === "available") {
      dismissVersion(current.update.release.version);
    }
    setState({ kind: "closed" });
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    const autoTimer = window.setTimeout(() => {
      if (Date.now() - lastAutoCheckRef.current >= AUTO_RECHECK_MS) {
        void runCheckRef.current(false);
      }
    }, AUTO_CHECK_DELAY_MS);

    const onManualCheck = () => {
      void runCheckRef.current(true);
    };
    window.addEventListener(UPDATE_CHECK_EVENT, onManualCheck);

    let cancelled = false;
    let appStateHandle: PluginListenerHandle | null = null;
    if (Capacitor.isNativePlatform()) {
      void App.addListener("appStateChange", ({ isActive }) => {
        if (!isActive || cancelled) return;
        const current = stateRef.current;
        if (current.kind === "permission") {
          window.setTimeout(() => {
            if (!cancelled) void tryInstallAgainRef.current();
          }, 420);
          return;
        }
        if (Date.now() - lastAutoCheckRef.current >= AUTO_RECHECK_MS) {
          void runCheckRef.current(false);
        }
      })
        .then((handle) => {
          if (cancelled) void handle.remove().catch(() => {});
          else appStateHandle = handle;
        })
        .catch(() => {});
    }

    return () => {
      cancelled = true;
      mountedRef.current = false;
      window.clearTimeout(autoTimer);
      window.removeEventListener(UPDATE_CHECK_EVENT, onManualCheck);
      if (appStateHandle) void appStateHandle.remove().catch(() => {});
    };
  }, []);

  useEffect(
    () => () => {
      void progressHandleRef.current?.remove().catch(() => {});
    },
    [],
  );

  if (state.kind === "closed") return null;

  const ringMode: "spin" | "determinate" = state.kind === "downloading" ? "determinate" : "spin";
  const ringProgress = state.kind === "downloading" ? state.progress : 0;

  let icon: ReactNode = <ArrowDownToLine size={25} />;
  let center: ReactNode = icon;
  let eyebrow = "Moonship Notes update";
  let title = "Update available";
  let description: ReactNode = null;
  let highlights: string[] = [];
  let footer: ReactNode = null;
  let closable = true;
  let closeRemembers = false;
  let footnote: string | null = null;

  if (state.kind === "checking") {
    icon = <RefreshCw size={22} className="update-icon-spin" />;
    center = icon;
    title = "Checking for updates";
    description = "Looking for the newest Moonship Notes release…";
    footer = <SecondaryButton onClick={() => closePopup(false)}>Close</SecondaryButton>;
  } else if (state.kind === "available") {
    const release = state.update.release;
    eyebrow = `Version ${release.version} is ready`;
    title = "Update available";
    description = (
      <>
        You&apos;re on <span className="font-semibold text-white/85">v{state.update.currentVersion}</span>.
        Install <span className="font-semibold text-white/85">v{release.version}</span> for the latest
        fixes{release.assetSize ? ` · ${formatBytes(release.assetSize)}` : ""}.
      </>
    );
    highlights = releaseHighlights(release.notes);
    closable = true;
    closeRemembers = true;
    footnote = "Official APK from GitHub Releases · Android asks you to confirm the install";
    footer = (
      <>
        <PrimaryButton onClick={() => void startDownload(state.update)}>Update now</PrimaryButton>
        <SecondaryButton onClick={() => closePopup(true)}>Later</SecondaryButton>
      </>
    );
  } else if (state.kind === "downloading") {
    const percent = Math.max(0, Math.min(100, state.progress));
    center = (
      <span className="text-[22px] font-semibold tabular-nums tracking-tight text-white">
        {percent}%
      </span>
    );
    eyebrow = `Updating to v${state.update.release.version}`;
    title = "Downloading update";
    description = (
      <>
        {formatBytes(state.downloaded)} of{" "}
        {formatBytes(state.total || state.update.release.assetSize || 0)} · keep the app open while
        the APK downloads.
      </>
    );
    closable = false;
    footnote = "The Android installer opens automatically when the download finishes";
    footer = <SecondaryButton onClick={cancelDownload}>Cancel download</SecondaryButton>;
  } else if (state.kind === "permission") {
    icon = <ShieldAlert size={24} />;
    center = icon;
    eyebrow = `Update to v${state.update.release.version}`;
    title = "Allow app installs";
    description =
      "Android needs your permission to open the package installer. Allow installs from Moonship Notes in Settings, then come back — the installer opens automatically.";
    footnote = "Only this app's update APK is installed, and Android still asks you to confirm it";
    footer = (
      <>
        <PrimaryButton onClick={() => void openSettings()}>Open settings</PrimaryButton>
        <SecondaryButton onClick={() => void tryInstallAgain()}>
          I&apos;ve allowed it — install
        </SecondaryButton>
        <GhostButton onClick={() => closePopup(false)}>Not now</GhostButton>
      </>
    );
  } else if (state.kind === "installer") {
    icon = <PackageCheck size={24} />;
    center = icon;
    eyebrow = `Update to v${state.update.release.version}`;
    title = state.web ? "Download started" : "Installer opened";
    description = state.web
      ? "The APK download opened in a new browser tab. Open it on your Android device to install the update."
      : "Follow the Android installer prompt to finish updating. If you closed it by accident, you can open the installer again.";
    closable = !state.web;
    footer = state.web ? (
      <PrimaryButton onClick={() => closePopup(false)}>Done</PrimaryButton>
    ) : (
      <>
        <PrimaryButton onClick={() => void tryInstallAgain()}>Open installer again</PrimaryButton>
        <SecondaryButton onClick={() => closePopup(false)}>Close</SecondaryButton>
      </>
    );
  } else if (state.kind === "error") {
    icon = <TriangleAlert size={24} />;
    center = icon;
    eyebrow = state.update
      ? `Update to v${state.update.release.version}`
      : "Moonship Notes update";
    title = "Update couldn't finish";
    description = state.message;
    footer = (
      <>
        <PrimaryButton
          onClick={() => {
            if (state.update) void startDownload(state.update);
            else void runCheckRef.current(true);
          }}
        >
          {state.update ? "Try again" : "Check again"}
        </PrimaryButton>
        <SecondaryButton onClick={() => closePopup(false)}>Close</SecondaryButton>
      </>
    );
  } else {
    icon = <Check size={25} />;
    center = icon;
    title = "You're up to date";
    description = `Moonship Notes v${state.currentVersion} is the newest version.`;
    footer = <PrimaryButton onClick={() => closePopup(false)}>Done</PrimaryButton>;
  }

  return (
    <div className="update-backdrop fixed inset-0 z-[120] flex items-center justify-center overflow-y-auto bg-black/75 px-5 py-6 backdrop-blur-md">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="update-popup-title"
        aria-describedby="update-popup-desc"
        data-busy={state.kind === "downloading" || state.kind === "checking" ? "true" : "false"}
        className="update-card relative w-full max-w-[384px] overflow-hidden rounded-[30px] border border-white/10 bg-[#121216] px-6 pb-6 pt-8 text-center shadow-[0_36px_100px_-24px_rgba(0,0,0,0.95)]"
      >
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-10 -top-24 h-40 rounded-full bg-gradient-to-r from-[#67E8F9]/25 via-[#8B5CF6]/30 to-[#F472B6]/25 blur-3xl"
        />
        {closable ? (
          <button
            type="button"
            onClick={() => closePopup(closeRemembers)}
            aria-label="Close update dialog"
            className="absolute right-4 top-4 z-10 grid size-9 place-items-center rounded-full border border-white/10 bg-white/5 text-white/60 transition hover:text-white active:scale-95"
          >
            <X size={16} />
          </button>
        ) : null}

        <UpdateRing mode={ringMode} progress={ringProgress} center={center} />

        <p className="mt-5 text-[11px] font-semibold uppercase tracking-[0.18em] text-white/45">
          {eyebrow}
        </p>
        <h2
          id="update-popup-title"
          className="mt-2 text-[24px] font-semibold leading-tight tracking-[-0.02em] text-white"
        >
          {title}
        </h2>
        <p
          id="update-popup-desc"
          className="mx-auto mt-2 max-w-[304px] text-[13.5px] leading-relaxed text-white/60"
        >
          {description}
        </p>

        {highlights.length > 0 ? (
          <ul className="mt-4 max-h-[128px] space-y-1.5 overflow-y-auto rounded-2xl border border-white/[0.07] bg-white/[0.035] px-4 py-3 text-left text-[12.5px] leading-snug text-white/70">
            {highlights.map((line, index) => (
              <li key={index} className="flex gap-2">
                <span
                  aria-hidden
                  className="mt-[7px] size-1.5 shrink-0 rounded-full bg-gradient-to-r from-[#67E8F9] to-[#F472B6]"
                />
                <span>{line}</span>
              </li>
            ))}
          </ul>
        ) : null}

        <div className="mt-5 flex flex-col gap-2">{footer}</div>
        {footnote ? <p className="mt-4 text-[11px] leading-snug text-white/35">{footnote}</p> : null}
      </div>
    </div>
  );
}
