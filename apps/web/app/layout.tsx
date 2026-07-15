import "./globals.css";
import type { Metadata } from "next";
import Script from "next/script";
import { Suspense } from "react";
import { Inter, Sora, Noto_Sans_Devanagari } from "next/font/google";
import { NextIntlClientProvider } from "next-intl";
import { Providers } from "@/components/Providers";
import { RouteProgress } from "@/components/RouteProgress";
import { getLocale, loadMessages } from "@/lib/locale";

// Body / UI face — high legibility workhorse.
const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans",
  display: "swap",
});

// Display face — confident geometric grotesque for headings.
const sora = Sora({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-display",
  display: "swap",
});

// Devanagari coverage so the Hindi locale renders consistently across devices.
const notoDeva = Noto_Sans_Devanagari({
  subsets: ["devanagari"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-deva",
  display: "swap",
});

export const metadata: Metadata = {
  title: "WorkistoIndia Staffing — Jobs for India",
  description: "AI-powered job portal with ATS resume tools, employer hiring, and partner commissions.",
  icons: {
    icon: "/logo.png",
    shortcut: "/logo.png",
    apple: "/logo.png",
  },
  openGraph: {
    title: "WorkistoIndia Staffing — Jobs for India",
    description: "AI-powered job portal with ATS resume tools, employer hiring, and partner commissions.",
    images: [{ url: "/logo.png" }],
    type: "website",
  },
  twitter: {
    card: "summary",
    title: "WorkistoIndia Staffing — Jobs for India",
    description: "AI-powered job portal with ATS resume tools, employer hiring, and partner commissions.",
    images: ["/logo.png"],
  },
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = getLocale();
  const messages = await loadMessages(locale);
  return (
    <html lang={locale} className={`${inter.variable} ${sora.variable} ${notoDeva.variable}`}>
      <head>
        {process.env.NODE_ENV === "development" && (
          <Script
            src="//unpkg.com/react-grab/dist/index.global.js"
            crossOrigin="anonymous"
            strategy="beforeInteractive"
          />
        )}
      </head>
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
