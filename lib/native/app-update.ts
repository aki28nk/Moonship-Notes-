"use client";

import { App } from "@capacitor/app";
import { Capacitor, registerPlugin, type PluginListenerHandle } from "@capacitor/core";

/**
 * In-app APK updates.
 *
 * Moonship Notes is distributed from GitHub Releases rather than an app store,
 * so the updater reads the latest release from the GitHub API, compares its
 * version with the installed app and - with the MoonshipUpdater native plugin -
 * downloads the APK into the app cache and hands it to Android's package
 * installer. Nothing is installed silently: the user confirms in the system UI.
 */

const REPO = "aki28nk/Moonship-Notes-";
export const RELEASES_PAGE_URL = `https://github.com/${REPO}/releases/latest`;
const LATEST_RELEASE_API = `https://api.github.com/repos/${REPO}/releases/latest`;
const CACHE_KEY = "moonship:update-cache-v1";
const DISMISS_KEY = "moonship:update-dismissed-v1";
const CACHE_TTL_MS = 6 * 60 * 60 * 1000;
export const UPDATE_CHECK_EVENT = "moonship:check-update";

export interface UpdateRelease {
  /** Normalised version (no leading "v"), e.g. "1.3.0". */
  version: string;
  tag: string;
  title: string;
  notes: string;
  publishedAt: string | null;
  htmlUrl: string;
  assetName: string | null;
  assetUrl: string | null;
  assetSize: number | null;
}

export type UpdateCheckResult =
  | { status: "available"; currentVersion: string; release: UpdateRelease }
  | { status: "latest"; currentVersion: string; latestVersion: string }
  | { status: "error"; message: string };

export interface DownloadProgress {
  /** 0-100, or -1 when the server did not send a content length. */
  progress: number;
  downloaded: number;
  total: number;
}

export interface NativeInstallResult {
  needsPermission?: boolean;
  installerOpened?: boolean;
}

export interface MoonshipUpdaterPlugin {
  downloadAndInstall(options: { url: string; fileName: string }): Promise<NativeInstallResult>;
  install(options: { fileName: string }): Promise<NativeInstallResult>;
  cancelDownload(): Promise<void>;
  shareFile(options: { fileName: string; mimeType: string; base64: string }): Promise<void>;
  checkInstallPermission(): Promise<{ granted: boolean }>;
  openInstallSettings(): Promise<{ granted?: boolean }>;
  addListener(
    eventName: "downloadProgress",
    listenerFunc: (data: DownloadProgress) => void,
  ): Promise<PluginListenerHandle>;
}

export const MoonshipUpdater = registerPlugin<MoonshipUpdaterPlugin>("MoonshipUpdater");

interface GitHubAsset {
  name?: unknown;
  size?: unknown;
  browser_download_url?: unknown;
}

interface GitHubRelease {
  tag_name?: unknown;
  name?: unknown;
  body?: unknown;
  published_at?: unknown;
  html_url?: unknown;
  assets?: unknown;
}

export function normalizeVersion(value: string | null | undefined): string {
  return (value ?? "").trim().replace(/^v/i, "");
}

/** The version compiled into this web bundle (web / fallback). */
export function buildVersion(): string {
  return normalizeVersion(process.env.NEXT_PUBLIC_APP_VERSION) || "0.0.0";
}

/** The installed app version on Android; the bundled version elsewhere. */
export async function getCurrentVersion(): Promise<string> {
  if (Capacitor.isNativePlatform()) {
    try {
      const info = await App.getInfo();
      if (info?.version) return normalizeVersion(info.version);
    } catch {
      // Fall back to the bundled version below.
    }
  }
  return buildVersion();
}

/** Compares dotted numeric versions: >0 when a is newer than b. */
export function compareVersions(a: string, b: string): number {
  const parse = (value: string) =>
    normalizeVersion(value)
      .split(/[-+]/)[0]
      .split(".")
      .map((part) => {
        const parsed = Number.parseInt(part.replace(/[^\d].*$/, ""), 10);
        return Number.isFinite(parsed) ? parsed : 0;
      });
  const left = parse(a);
  const right = parse(b);
  const length = Math.max(left.length, right.length, 3);
  for (let index = 0; index < length; index += 1) {
    const x = left[index] ?? 0;
    const y = right[index] ?? 0;
    if (x !== y) return x > y ? 1 : -1;
  }
  return 0;
}

function readCachedRelease(): UpdateRelease | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { savedAt?: number; release?: UpdateRelease };
    if (!parsed?.savedAt || !parsed.release || typeof parsed.release.version !== "string") return null;
    if (Date.now() - parsed.savedAt > CACHE_TTL_MS) return null;
    return parsed.release;
  } catch {
    return null;
  }
}

function writeCachedRelease(release: UpdateRelease): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(CACHE_KEY, JSON.stringify({ savedAt: Date.now(), release }));
  } catch {
    // Storage disabled: the next check simply asks GitHub again.
  }
}

function parseRelease(data: GitHubRelease): UpdateRelease | null {
  if (typeof data.tag_name !== "string" || !data.tag_name.trim()) return null;
  const version = normalizeVersion(data.tag_name);
  if (!/^\d/.test(version)) return null;

  const assets = Array.isArray(data.assets) ? (data.assets as GitHubAsset[]) : [];
  const apkAssets = assets.filter(
    (asset): asset is { name: string; size?: number; browser_download_url: string } =>
      typeof asset?.name === "string" &&
      typeof asset?.browser_download_url === "string" &&
      /\.apk$/i.test(asset.name) &&
      /^https:\/\//i.test(asset.browser_download_url),
  );
  const apk = apkAssets.find((asset) => asset.name === "app-debug.apk") ?? apkAssets[0] ?? null;

  return {
    version,
    tag: data.tag_name,
    title:
      typeof data.name === "string" && data.name.trim()
        ? data.name.trim()
        : `Moonship Notes ${version}`,
    notes: typeof data.body === "string" ? data.body : "",
    publishedAt: typeof data.published_at === "string" ? data.published_at : null,
    htmlUrl:
      typeof data.html_url === "string" && /^https:\/\//i.test(data.html_url)
        ? data.html_url
        : `https://github.com/${REPO}/releases/tag/${encodeURIComponent(data.tag_name)}`,
    assetName: apk?.name ?? null,
    assetUrl: apk?.browser_download_url ?? null,
    assetSize: typeof apk?.size === "number" && apk.size > 0 ? apk.size : null,
  };
}

async function fetchLatestRelease(force: boolean): Promise<UpdateRelease> {
  if (!force) {
    const cached = readCachedRelease();
    if (cached) return cached;
  }
  const response = await fetch(LATEST_RELEASE_API, {
    headers: { Accept: "application/vnd.github+json" },
    cache: "no-store",
  });
  if (!response.ok) {
    throw new Error(`GitHub answered ${response.status}`);
  }
  const release = parseRelease((await response.json()) as GitHubRelease);
  if (!release) throw new Error("Unexpected release data");
  writeCachedRelease(release);
  return release;
}

export async function checkForUpdate(options: { force?: boolean } = {}): Promise<UpdateCheckResult> {
  try {
    const currentVersion = await getCurrentVersion();
    const release = await fetchLatestRelease(Boolean(options.force));
    if (compareVersions(release.version, currentVersion) > 0) {
      if (!release.assetUrl) {
        return {
          status: "error",
          message: `Version ${release.version} is out, but its APK isn't attached yet. Try again soon.`,
        };
      }
      return { status: "available", currentVersion, release };
    }
    return { status: "latest", currentVersion, latestVersion: release.version };
  } catch (error) {
    const status = /GitHub answered (\d+)/.exec(error instanceof Error ? error.message : "")?.[1];
    if (status === "403" || status === "429") {
      return {
        status: "error",
        message: "GitHub is limiting update checks right now. Please try again in a little while.",
      };
    }
    return {
      status: "error",
      message: "Couldn't check for updates. Check your internet connection and try again.",
    };
  }
}

/** Asks the mounted update popup to run a manual (forced) check. */
export function requestUpdateCheck(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(UPDATE_CHECK_EVENT));
}

export function getDismissedVersion(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(DISMISS_KEY);
  } catch {
    return null;
  }
}

export function dismissVersion(version: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(DISMISS_KEY, normalizeVersion(version));
  } catch {
    // Dismissal then only lasts this session.
  }
}

export function clearDismissedVersion(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(DISMISS_KEY);
  } catch {
    // Ignore storage errors.
  }
}

export function isNativeUpdaterAvailable(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.isPluginAvailable("MoonshipUpdater");
}

export function updateFileName(version: string): string {
  return `moonship-notes-${normalizeVersion(version).replace(/[^A-Za-z0-9._-]/g, "_")}.apk`;
}

/** Starts the native download; the plugin opens the package installer when done. */
export function startNativeUpdate(
  url: string,
  fileName: string,
): Promise<NativeInstallResult> {
  return MoonshipUpdater.downloadAndInstall({ url, fileName });
}

export function addDownloadProgressListener(
  listener: (progress: DownloadProgress) => void,
): Promise<PluginListenerHandle> {
  return MoonshipUpdater.addListener("downloadProgress", listener);
}

export function cancelNativeUpdate(): Promise<void> {
  return MoonshipUpdater.cancelDownload();
}

export function installDownloadedUpdate(fileName: string): Promise<NativeInstallResult> {
  return MoonshipUpdater.install({ fileName });
}

export async function checkInstallPermission(): Promise<boolean> {
  const result = await MoonshipUpdater.checkInstallPermission();
  return Boolean(result?.granted);
}

export function openInstallSettings(): Promise<{ granted?: boolean }> {
  return MoonshipUpdater.openInstallSettings();
}
