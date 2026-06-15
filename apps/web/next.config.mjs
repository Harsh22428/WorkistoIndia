import createNextIntlPlugin from "next-intl/plugin";
import { fileURLToPath } from "url";
import path from "path";

const withNextIntl = createNextIntlPlugin("./i18n/request.ts");

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Where to proxy /api/* (the Express API). Defaults to the local dev API so a
// single origin serves both the web and the API — no CORS, and one Cloudflare
// tunnel (on :3000) exposes the whole app. Override with API_PROXY_TARGET when
// the API runs elsewhere.
const API_PROXY_TARGET = process.env.API_PROXY_TARGET ?? "http://localhost:4000";

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  transpilePackages: ["@workisto/shared"],
  // Emit a self-contained server bundle for a small Docker runtime image.
  // outputFileTracingRoot points at the monorepo root so workspace deps
  // (@workisto/shared) are traced into the standalone output correctly.
  output: "standalone",
  experimental: {
    outputFileTracingRoot: path.join(__dirname, "../../"),
  },
  images: { remotePatterns: [{ protocol: "https", hostname: "**" }] },
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${API_PROXY_TARGET}/api/:path*` }];
  },
};

export default withNextIntl(nextConfig);
