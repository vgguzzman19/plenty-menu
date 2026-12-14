import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: false,
  // Only for "next dev": lets a phone on the same wifi load the page's scripts.
  allowedDevOrigins: ["192.168.1.212"],
  cacheComponents: true,
  partialPrefetching: true,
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

