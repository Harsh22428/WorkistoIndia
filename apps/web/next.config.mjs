import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./i18n/request.ts");

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  transpilePackages: ["@workisto/shared"],
  images: { remotePatterns: [{ protocol: "https", hostname: "**" }] },
};

export default withNextIntl(nextConfig);
