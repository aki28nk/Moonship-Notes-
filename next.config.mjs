import { readFileSync } from "node:fs";

const pkg = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8"));

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  env: {
    // Build-time app version, used by the web runtime and as a fallback for the updater.
    NEXT_PUBLIC_APP_VERSION: pkg.version,
  },
  images: {
    unoptimized: true,
  },
  // The Capacitor shell loads static files: its build is a static export with
  // the server API routes moved aside (see the APK workflow).
  ...(process.env.CAPACITOR_BUILD === "1" ? { output: "export" } : {}),
};

export default nextConfig;
