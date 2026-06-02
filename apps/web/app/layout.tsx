import "./globals.css";
import type { Metadata } from "next";
import { Suspense } from "react";
import { NextIntlClientProvider } from "next-intl";
import { Providers } from "@/components/Providers";
import { RouteProgress } from "@/components/RouteProgress";
import { getLocale, loadMessages } from "@/lib/locale";

export const metadata: Metadata = {
  title: "Workistoindia — Jobs for India",
  description: "AI-powered job portal with ATS resume tools, employer hiring, and partner commissions.",
  icons: {
    icon: "/logo.png",
    shortcut: "/logo.png",
    apple: "/logo.png",
  },
  openGraph: {
    title: "Workistoindia — Jobs for India",
    description: "AI-powered job portal with ATS resume tools, employer hiring, and partner commissions.",
    images: [{ url: "/logo.png" }],
    type: "website",
  },
  twitter: {
    card: "summary",
    title: "Workistoindia — Jobs for India",
    description: "AI-powered job portal with ATS resume tools, employer hiring, and partner commissions.",
    images: ["/logo.png"],
  },
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = getLocale();
  const messages = await loadMessages(locale);
  return (
    <html lang={locale}>
      <body>
        <Suspense fallback={null}>
          <RouteProgress />
        </Suspense>
        <NextIntlClientProvider locale={locale} messages={messages}>
          <Providers>{children}</Providers>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
