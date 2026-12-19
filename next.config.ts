import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Dashboard data is live/session-scoped, so we render dynamically instead of using Cache Components.
  serverExternalPackages: ["firebase-admin"],
  images: { remotePatterns: [{ protocol: "https", hostname: "firebasestorage.googleapis.com" }] },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
