"use client";
import { useEffect, useState } from "react";
import { PersonProfiles } from "./PersonProfiles";
import Link from "next/link";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";

// Launch toggle: mobile verification is deferred while WhatsApp/SMS is pending.
// When off, hide the verified/unverified badge + verify link (the /verify-phone
// flow needs an SMS provider that isn't configured yet).
const REQUIRE_MOBILE_OTP = process.env.NEXT_PUBLIC_REQUIRE_MOBILE_OTP === "true";

// Display names for the internal role enum. registration_partner is always
// shown to users as "ARC (Authorized Registration Center)" (matches the badge
// on /arc/register, /arc/login, admin logs, and superadmin partners).
const ROLE_LABELS: Record<string, string> = {
  registration_partner: "ARC (Authorized Registration Center)",
  bd_partner: "BD Partner",
};
const roleLabel = (role: string) => ROLE_LABELS[role] ?? role.replace(/_/g, " ");

interface MeUser {
  id: number;
  name: string | null;
  email: string;
  mobile: string | null;
  mobile_verified: boolean;
  role: string;
  locale: string;
}

export function BasicProfileForm() {
  const [user, setUser] = useState<MeUser | null>(null);
  const [name, setName] = useState("");
  const [locale, setLocale] = useState<"en" | "hi">("en");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    (async () => {
      try {
        const res = await api<{ user: MeUser }>("/api/auth/me");
        setUser(res.user);
        setName(res.user.name ?? "");
        setLocale((res.user.locale as "en" | "hi") ?? "en");
      } catch (e: any) {
        setErr(e?.message ?? "Failed to load");
      } finally { setLoading(false); }
    })();
  }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true); setSaved(false); setErr("");
    try {
      const res = await api<{ user: MeUser }>("/api/auth/me", {
        method: "PATCH",
        body: JSON.stringify({ name, locale }),
      });
      setUser(res.user);
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } catch (e: any) {
      setErr(e?.message ?? "Save failed");
    } finally { setSaving(false); }
  }

  if (loading) {
    return <div className="card"><div className="h-24 animate-pulse rounded-xl bg-ink-100" /></div>;
  }
  if (!user) {
    return <div className="card text-sm text-danger-600">{err || "Could not load account."}</div>;
  }

  return (
    <form onSubmit={save} className="card space-y-5">
      <div>
        <h3 className="font-display text-lg font-bold text-ink-900">Account details</h3>
        <p className="mt-1 text-sm text-ink-500">Your basic account info. Email and phone changes have separate flows.</p>
      </div>

      {["candidate", "employer"].includes(user.role) && <PersonProfiles ownerId={user.id} verified={Boolean(user.mobile && user.mobile_verified)} />}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="field">
          <label className="label">Full name</label>
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} required minLength={2} />
        </div>

        <div className="field">
          <label className="label">Language</label>
          <select className="input" value={locale} onChange={(e) => setLocale(e.target.value as "en" | "hi")}>
            <option value="en">English</option>
            <option value="hi">हिंदी</option>
          </select>
        </div>

        <div className="field">
          <label className="label">Email</label>
          <input className="input bg-ink-50" value={user.email} disabled />
          <p className="help">To change your email, contact support.</p>
        </div>

        <div className="field">
          <label className="label">Mobile</label>
          <div className="relative">
            <input className="input bg-ink-50 pr-24" value={user.mobile ?? "Not set"} disabled />
            {REQUIRE_MOBILE_OTP && (
              <span className={`absolute right-2 top-1/2 -translate-y-1/2 rounded-md px-2 py-1 text-xs font-semibold ${user.mobile_verified ? "bg-success-50 text-success-700" : "bg-warning-50 text-warning-700"}`}>
                {user.mobile_verified ? "Verified" : "Unverified"}
              </span>
            )}
          </div>
          {REQUIRE_MOBILE_OTP && (
            <p className="help">
              <Link href={`/verify-phone?next=${encodeURIComponent(typeof window !== "undefined" ? window.location.pathname : "/")}`} className="link">
                Change or verify mobile
              </Link>
            </p>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between">
        <div className="text-xs text-ink-500">Role: <span className="font-semibold">{roleLabel(user.role)}</span></div>
        <div className="flex items-center gap-3">
          {saved && <span className="text-sm font-semibold text-success-700">Saved.</span>}
          {err && <span className="text-sm text-danger-700">{err}</span>}
          <Button type="submit" loading={saving} rightIcon={<Icon.Check size={14} />}>Save changes</Button>
        </div>
      </div>
    </form>
  );
}
