"use client";
import { useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import { api } from "@/lib/api";
import { supabase } from "@/lib/supabase";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";

const ROLE_OPTIONS = [
  { value: "candidate", label: "I'm a Candidate", desc: "Find jobs across India", icon: <Icon.Users /> },
  { value: "employer", label: "I'm an Employer", desc: "Hire 3× faster with AI", icon: <Icon.Building /> },
  { value: "registration_partner", label: "Registration Partner", desc: "Earn per registration", icon: <Icon.ShieldCheck /> },
  { value: "bd_partner", label: "BD Partner", desc: "Earn from employer leads", icon: <Icon.Briefcase /> },
];

function nextPathForRole(role: string) {
  if (role === "employer") return "/employer";
  if (role === "candidate") return "/candidate";
  return `/${role}`;
}

export default function Register() {
  const params = useSearchParams();
  const router = useRouter();
  const [form, setForm] = useState({
    name: "", email: "", mobile: "", password: "",
    role: params.get("role") ?? "candidate",
  });
  const [showPwd, setShowPwd] = useState(false);
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setErr(""); setLoading(true);
    try {
      await api("/api/auth/register", { method: "POST", body: JSON.stringify(form) });
      router.push(`/login?next=${nextPathForRole(form.role)}`);
    } catch (e: any) { setErr(e.message ?? "Something went wrong"); }
    finally { setLoading(false); }
  }

  async function google() {
    // Persist intended role so /sync picks it up after the OAuth round-trip.
    if (typeof window !== "undefined") sessionStorage.setItem("pending_role", form.role);
    const next = nextPathForRole(form.role);
    const redirectTo = `${window.location.origin}/callback?next=${encodeURIComponent(next)}`;
    await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo, queryParams: { prompt: "select_account" } },
    });
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display">Create your account</h1>
        <p className="mt-1 text-sm text-ink-500">Already have one? <Link className="link font-semibold" href="/login">Sign in</Link></p>
      </div>

      <div className="card space-y-5">
        <div>
          <div className="label">I want to</div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {ROLE_OPTIONS.map((r) => {
              const active = form.role === r.value;
              return (
                <button
                  key={r.value}
                  type="button"
                  onClick={() => setForm({ ...form, role: r.value })}
                  className={`flex items-start gap-3 rounded-2xl border p-3 text-left transition ${active ? "border-brand bg-brand-50" : "border-ink-100 bg-white hover:border-ink-200"}`}
                >
                  <span className={`grid h-9 w-9 place-items-center rounded-xl ${active ? "bg-brand text-white" : "bg-ink-100 text-ink-600"}`}>{r.icon}</span>
                  <span>
                    <span className="block text-sm font-semibold text-ink-900">{r.label}</span>
                    <span className="block text-xs text-ink-500">{r.desc}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <form onSubmit={submit} className="space-y-4">
          <div className="field">
            <label className="label">Full name</label>
            <input className="input" placeholder="Your full name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="field">
              <label className="label">Email</label>
              <div className="relative">
                <Icon.Mail className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" size={16} />
                <input className="input pl-10" type="email" placeholder="you@email.com" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
              </div>
            </div>
            <div className="field">
              <label className="label">Mobile</label>
              <div className="relative">
                <Icon.Phone className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" size={16} />
                <input className="input pl-10" placeholder="+91 9xxxx xxxxx" value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value })} required />
              </div>
            </div>
          </div>
          <div className="field">
            <label className="label">Password</label>
            <div className="relative">
              <input className="input pr-10" type={showPwd ? "text" : "password"} placeholder="At least 6 characters" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required minLength={6} />
              <button type="button" onClick={() => setShowPwd((v) => !v)} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-ink-400 hover:text-ink-700" aria-label="Toggle password">
                <Icon.Eye size={16} />
              </button>
            </div>
            <p className="help">We'll never share your details.</p>
          </div>

          {err && <div className="rounded-xl bg-danger-50 p-3 text-sm text-danger-700">{err}</div>}

          <Button type="submit" className="w-full" loading={loading}>Create account</Button>
        </form>

        <div className="my-5 flex items-center gap-3">
          <div className="h-px flex-1 bg-ink-100" />
          <span className="text-xs text-ink-400">or</span>
          <div className="h-px flex-1 bg-ink-100" />
        </div>

        <Button onClick={google} variant="outline" className="w-full" leftIcon={
          <svg width="16" height="16" viewBox="0 0 48 48" aria-hidden>
            <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.2 29.3 35 24 35c-6.1 0-11-4.9-11-11s4.9-11 11-11c2.7 0 5.2 1 7.1 2.7l5.7-5.7C32.7 6.7 28.6 5 24 5 13.5 5 5 13.5 5 24s8.5 19 19 19 19-8.5 19-19c0-1.2-.1-2.3-.4-3.5z"/>
            <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 16 19 13 24 13c2.7 0 5.2 1 7.1 2.7l5.7-5.7C32.7 6.7 28.6 5 24 5 16.4 5 9.9 9.3 6.3 14.7z"/>
            <path fill="#4CAF50" d="M24 43c4.5 0 8.6-1.7 11.7-4.5l-5.4-4.6C28.5 35.3 26.4 36 24 36c-5.3 0-9.7-3.4-11.3-8l-6.5 5C9.5 38.6 16.2 43 24 43z"/>
            <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.3-2.3 4.3-4.4 5.7l5.4 4.6C40.7 36 44 30.5 44 24c0-1.2-.1-2.3-.4-3.5z"/>
          </svg>
        }>
          Continue with Google
        </Button>
        <p className="mt-2 text-center text-xs text-ink-500">You'll verify your phone on the next step.</p>
      </div>

      <p className="text-center text-xs text-ink-500">By signing up you agree to the <Link href="/terms" className="link">Terms</Link> and <Link href="/privacy" className="link">Privacy Policy</Link>.</p>
    </div>
  );
}
