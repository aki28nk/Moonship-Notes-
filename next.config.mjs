/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: {
    unoptimized: true,
  },
  // The Capacitor shell loads static files: its build is a static export with
  // the server API routes moved aside (see the APK workflow).
  ...(process.env.CAPACITOR_BUILD === "1" ? { output: "export" } : {}),
};

export default nextConfig;
