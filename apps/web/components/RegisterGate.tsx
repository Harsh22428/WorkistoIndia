"use client";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { RegisterForm } from "@/components/auth/RegisterForm";
import { Logo } from "@/components/ui/Logo";
import { BrandName } from "@/components/ui/BrandName";

const VISITOR_KEY = "workisto_visitor_mode";

// Legal & safety pages must be readable without an account — the register
// form itself links to them (Terms checkbox, Safety "Learn more").
const UNGATED_PATHS = ["/terms", "/privacy", "/refund", "/safety", "/delete-account", "/mitra", "/contact"];

// Gate for the public site: first-time visitors are asked whether they're
// looking for a job or hiring, then land straight on the registration form
// pre-filled with that role. "Continue as Visitor" skips both and lets them
// browse the public site (About Us, Contact, Jobs, etc.) freely for the rest
// of the browser session — re-opening the site later re-prompts, same as a
// fresh visit.
//
// Signed-in users pass straight through (the gate renders nothing for them).
export function RegisterGate() {
  // "checking" until we know whether there's a session, so we neither flash the
  // wall at a logged-in user nor flash the site at a logged-out one.
  const [status, setStatus] = useState<"checking" | "locked" | "open">("checking");
  const [stage, setStage] = useState<"role" | "form">("role");
  const [role, setRole] = useState<"candidate" | "employer">("candidate");
  const pathname = usePathname();

  useEffect(() => {
    let active = true;
    async function resolve() {
      const { data } = await supabase.auth.getSession();
      if (!active) return;
      if (data.session) { setStatus("open"); return; }
      let visitor = false;
      try { visitor = sessionStorage.getItem(VISITOR_KEY) === "1"; } catch { visitor = false; }
      setStatus(visitor ? "open" : "locked");
    }
    resolve();
    // React to login/logout in this or another tab without a reload.
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => {
      if (active) setStatus(session ? "open" : "locked");
    });
    return () => { active = false; sub.subscription.unsubscribe(); };
  }, []);

  const ungated = UNGATED_PATHS.some((p) => pathname === p || pathname?.startsWith(`${p}/`));

  // Lock page scroll while the wall is up.
  useEffect(() => {
    if (status !== "locked" || ungated) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, [status, ungated]);

  function continueAsVisitor() {
    try { sessionStorage.setItem(VISITOR_KEY, "1"); } catch { /* ignore */ }
    setStatus("open");
  }

  function pickRole(r: "candidate" | "employer") {
    setRole(r);
    setStage("form");
  }

  if (status !== "locked" || ungated) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Register to continue"
      className="fixed inset-0 z-[95] overflow-y-auto bg-ink-900/50 backdrop-blur-md"
    >
      {/* The site behind stays visible but blurred + dimmed (frosted glass);
          a soft brand-blue glow keeps the overlay in the site color scheme. */}
      <div className="absolute inset-0 bg-[radial-gradient(70%_70%_at_30%_20%,rgba(31,67,240,0.25),transparent_60%)]" />

      <div className="relative flex min-h-full items-start justify-center p-4 sm:items-center">
        <div className="w-full max-w-md sm:max-w-2xl lg:max-w-4xl">
          <div className="mb-5 flex flex-col items-center text-center">
            <Logo size={44} priority />
            <BrandName className="mt-3 font-display text-lg font-bold text-white">Jobodaya Staffing</BrandName>
            <p className="mt-1 text-sm text-white/70">
              {stage === "role" ? "Tell us who you are to get started." : "Create your free account to continue."}
            </p>
          </div>

          <div className="rounded-3xl border border-white/60 bg-white/90 p-5 shadow-2xl backdrop-blur-sm sm:p-6">
            {stage === "role" ? (
              <div className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <RoleCard
                    role="candidate"
                    image="/illustrations/job-seeker.jpg"
                    title="I'm looking for a job"
                    subtitle="Find jobs across India"
                    onClick={() => pickRole("candidate")}
                  />
                  <RoleCard
                    role="employer"
                    image="/illustrations/hiring.jpg"
                    title="I'm hiring"
                    subtitle="Hire 3× faster with AI"
                    onClick={() => pickRole("employer")}
                  />
                </div>
                <button type="button" onClick={continueAsVisitor} className="w-full text-center text-sm font-semibold text-ink-500 hover:text-ink-700">
                  Continue as Visitor →
                </button>
              </div>
            ) : (
              <RegisterForm initialRole={role} />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function RoleCard({
  role,
  image,
  title,
  subtitle,
  onClick,
}: {
  role: "candidate" | "employer";
  image: string;
  title: string;
  subtitle: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={[
        "group flex h-full w-full flex-col overflow-hidden rounded-2xl border border-ink-100 bg-white text-left transition",
        role === "candidate"
          ? "hover:border-brand hover:shadow-pop"
          : "hover:border-accent hover:shadow-pop",
      ].join(" ")}
    >
      <div className="relative aspect-[3/2] w-full overflow-hidden bg-ink-100">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={image}
          alt=""
          loading="eager"
          className="h-full w-full object-cover object-center transition duration-300 group-hover:scale-[1.02]"
        />
      </div>
      <div className="px-4 pt-3">
        <span className="font-display text-base font-bold text-ink-900">{title}</span>
      </div>
      <div className="px-4 pb-4 pt-1">
        <span className="text-sm text-ink-600">{subtitle}</span>
      </div>
    </button>
  );
}
