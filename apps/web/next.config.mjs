import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./i18n/request.ts");

// Where to proxy /api/* (the Express API). Defaults to the local dev API so a
// single origin serves both the web and the API — no CORS, and one Cloudflare
// tunnel (on :3000) exposes the whole app. Override with API_PROXY_TARGET when
// the API runs elsewhere.
const API_PROXY_TARGET = process.env.API_PROXY_TARGET ?? "http://localhost:4000";

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  transpilePackages: ["@workisto/shared"],
  images: { remotePatterns: [{ protocol: "https", hostname: "**" }] },
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${API_PROXY_TARGET}/api/:path*` }];
  },
};

export default withNextIntl(nextConfig);
