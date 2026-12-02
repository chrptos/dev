import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Docker イメージを小さくするため server.js 単体で動く standalone 出力にする
  output: "standalone",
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
