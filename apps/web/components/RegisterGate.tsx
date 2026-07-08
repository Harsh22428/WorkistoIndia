"use client";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { RegisterForm } from "@/components/auth/RegisterForm";
import { Logo } from "@/components/ui/Logo";
import { BrandName } from "@/components/ui/BrandName";

// Hard registration wall for the public site. Visitors cannot see or use the
// site until they register (or sign in). Unlike a dismissible popup this has NO
// close button, ignores Escape/backdrop clicks, and never remembers a
// "dismissed" state — the only ways past it are completing signup or following
// the "Sign in" link (login lives on the ungated (auth) layout).
//
// Signed-in users pass straight through (the gate renders nothing for them).
export function RegisterGate() {
  // "checking" until we know whether there's a session, so we neither flash the
  // wall at a logged-in user nor flash the site at a logged-out one.
  const [status, setStatus] = useState<"checking" | "locked" | "open">("checking");

  useEffect(() => {
    let active = true;
    async function resolve() {
      const { data } = await supabase.auth.getSession();
      if (active) setStatus(data.session ? "open" : "locked");
    }
    resolve();
    // React to login/logout in this or another tab without a reload.
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => {
      if (active) setStatus(session ? "open" : "locked");
    });
    return () => { active = false; sub.subscription.unsubscribe(); };
  }, []);

  // Lock page scroll while the wall is up.
  useEffect(() => {
    if (status !== "locked") return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, [status]);

  if (status !== "locked") return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Register to continue"
      className="fixed inset-0 z-[95] overflow-y-auto bg-ink-900/95 backdrop-blur-md"
    >
      {/* Opaque brand backdrop so the site behind stays hidden. */}
      <div className="absolute inset-0 bg-[radial-gradient(70%_70%_at_30%_20%,rgba(31,67,240,0.35),transparent_60%)]" />
      <div className="absolute inset-0 bg-grid-faint bg-[size:32px_32px] opacity-10" />

      <div className="relative flex min-h-full items-start justify-center p-4 sm:items-center">
        <div className="w-full max-w-md">
          <div className="mb-5 flex flex-col items-center text-center">
            <Logo size={44} priority />
            <BrandName className="mt-3 font-display text-lg font-bold text-white">Workistoindia Staffing</BrandName>
            <p className="mt-1 text-sm text-white/70">Create your free account to continue.</p>
          </div>

          <div className="rounded-3xl bg-white p-5 shadow-2xl sm:p-6">
            <RegisterForm />
          </div>
        </div>
      </div>
    </div>
  );
}
