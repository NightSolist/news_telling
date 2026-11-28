import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  serverExternalPackages: ["rss-parser", "cheerio"],
};

export default nextConfig;