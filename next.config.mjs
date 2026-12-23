import { readFileSync } from "node:fs";

const pkg = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8"));

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  env: {
    // Build-time app version, used by the web runtime and as a fallback for the updater.
    NEXT_PUBLIC_APP_VERSION: pkg.version,
    // Direct Gemini calls inside the APK (no API server there).
    NEXT_PUBLIC_GEMINI_API_KEY: process.env.GEMINI_API_KEY ?? "",
    NEXT_PUBLIC_GEMINI_MODEL: process.env.GEMINI_MODEL ?? "gemini-3.5-flash-lite",
  },
  images: {
    unoptimized: true,
  },
  // The Capacitor shell loads static files: its build is a static export with
  // the server API routes moved aside (see the APK workflow).
  ...(process.env.CAPACITOR_BUILD === "1" ? { output: "export" } : {}),
};

export default nextConfig;
