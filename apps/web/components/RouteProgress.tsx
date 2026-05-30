"use client";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

export function RouteProgress() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [progress, setProgress] = useState(0);
  const [active, setActive] = useState(false);
  const [showSpinner, setShowSpinner] = useState(false);
  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const initialRender = useRef(true);

  const clearTimers = () => {
    timersRef.current.forEach(clearTimeout);
    timersRef.current = [];
  };

  const start = () => {
    clearTimers();
    setActive(true);
    setShowSpinner(false);
    setProgress(15);
    timersRef.current.push(setTimeout(() => setProgress(45), 80));
    timersRef.current.push(setTimeout(() => setProgress(70), 250));
    timersRef.current.push(setTimeout(() => setShowSpinner(true), 300));
    timersRef.current.push(setTimeout(() => setProgress(88), 600));
  };

  const finish = () => {
    clearTimers();
    setProgress(100);
    timersRef.current.push(
      setTimeout(() => {
        setActive(false);
        setShowSpinner(false);
        setProgress(0);
      }, 280)
    );
  };

  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (e.defaultPrevented) return;
      if (e.button !== 0) return;
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const anchor = (e.target as HTMLElement | null)?.closest("a");
      if (!anchor) return;
      const href = anchor.getAttribute("href");
      if (!href) return;
      if (anchor.target && anchor.target !== "_self") return;
      if (anchor.hasAttribute("download")) return;
      if (href.startsWith("#") || href.startsWith("mailto:") || href.startsWith("tel:")) return;
      if (/^https?:\/\//i.test(href)) {
        try {
          const u = new URL(href);
          if (u.origin !== window.location.origin) return;
        } catch {
          return;
        }
      }
      const current = window.location.pathname + window.location.search;
      if (href === current || href === window.location.pathname) return;
      start();
    }
    document.addEventListener("click", onClick, { capture: true });
    return () => document.removeEventListener("click", onClick, { capture: true } as any);
  }, []);

  useEffect(() => {
    if (initialRender.current) {
      initialRender.current = false;
      return;
    }
    finish();
    return () => clearTimers();
  }, [pathname, searchParams]);

  return (
    <>
      <div
        aria-hidden
        className="pointer-events-none fixed left-0 top-0 z-[70] h-[3px] w-full"
        style={{ opacity: active ? 1 : 0, transition: "opacity 200ms ease-out" }}
      >
        <div
          className="h-full bg-brand-gradient"
          style={{
            width: `${progress}%`,
            transition: "width 250ms cubic-bezier(0.4, 0, 0.2, 1)",
            boxShadow: "0 0 10px rgba(31,67,240,0.55), 0 0 4px rgba(249,115,22,0.45)",
          }}
        />
      </div>

      {active && showSpinner && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-4 right-4 z-[70] flex items-center gap-2.5 rounded-2xl border border-ink-100 bg-white/95 px-3 py-2 shadow-card backdrop-blur animate-fade-in-up"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.png" alt="" className="h-6 w-auto object-contain" />
          <span
            aria-hidden
            className="block h-4 w-4 animate-spin rounded-full border-2 border-ink-200 border-t-brand"
          />
          <span className="sr-only">Loading next page</span>
        </div>
      )}
    </>
  );
}
