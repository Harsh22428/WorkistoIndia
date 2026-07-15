"use client";
import { useEffect, useState } from "react";

const STORAGE_KEY = "workisto_splash_seen";

export function HomeSplash() {
  const [mounted, setMounted] = useState(false);
  const [visible, setVisible] = useState(false);
  const [fading, setFading] = useState(false);

  useEffect(() => {
    setMounted(true);
    let seen = false;
    try {
      seen = sessionStorage.getItem(STORAGE_KEY) === "1";
    } catch {
      seen = false;
    }
    if (seen) return;

    const reduce =
      typeof window !== "undefined" &&
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const holdMs = reduce ? 600 : 1800;
    setVisible(true);

    const fadeTimer = setTimeout(() => {
      setFading(true);
    }, holdMs);

    const removeTimer = setTimeout(() => {
      setVisible(false);
      try {
        sessionStorage.setItem(STORAGE_KEY, "1");
      } catch {
        /* ignore */
      }
    }, holdMs + 320);

    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(removeTimer);
    };
  }, []);

  if (!mounted || !visible) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading WorkistoIndia"
      className="fixed inset-0 z-[100] grid place-items-center bg-white"
      style={{
        opacity: fading ? 0 : 1,
        transition: "opacity 300ms ease-out",
        pointerEvents: fading ? "none" : "auto",
      }}
    >
      <div className="absolute inset-0 bg-hero-glow opacity-60" />
      <div className="relative flex flex-col items-center gap-6 px-6">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/logo.png"
          alt="WorkistoIndia"
          width={260}
          height={170}
          className="h-auto w-[220px] select-none animate-logo-pulse drop-shadow-[0_8px_24px_rgba(31,67,240,0.18)] md:w-[260px]"
        />

        <div className="flex items-center gap-1.5" aria-hidden>
          <span className="h-2 w-2 animate-bounce rounded-full bg-brand" />
          <span className="h-2 w-2 animate-bounce rounded-full bg-brand [animation-delay:120ms]" />
          <span className="h-2 w-2 animate-bounce rounded-full bg-accent [animation-delay:240ms]" />
        </div>

        <p className="text-xs font-semibold uppercase tracking-[0.25em] text-ink-500">
          Loading
        </p>
      </div>
    </div>
  );
}
