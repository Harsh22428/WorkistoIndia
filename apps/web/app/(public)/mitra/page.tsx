"use client";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { api } from "@/lib/api";
import { supabase } from "@/lib/supabase";

const storedCode = "jobodaya.mitra.handoff";

export default function MitraHandoffPage() {
  const [needsSignIn, setNeedsSignIn] = useState(false);
  const [destination, setDestination] = useState<string>();
  const [message, setMessage] = useState("Checking your Jobodaya account…");

  useEffect(() => {
    let active = true;
    async function connect() {
      const hash = new URLSearchParams(window.location.hash.slice(1));
      const incoming = hash.get("handoff");
      if (incoming && /^[A-Za-z0-9_-]{43}$/.test(incoming)) {
        sessionStorage.setItem(storedCode, incoming);
        window.history.replaceState(window.history.state, "", window.location.pathname);
      }
      const code = sessionStorage.getItem(storedCode);
      if (!code) {
        if (active) {
          setMessage("Sign in with your candidate account to check eligibility or view your Mitra dashboard.");
          setDestination("/mitra/enrollment");
        }
        return;
      }
      const { data } = await supabase.auth.getSession();
      if (!active) return;
      if (!data.session) {
        setNeedsSignIn(true);
        setMessage("Sign in with the same candidate account you used in the Jobodaya app.");
        return;
      }
      const result = await api<{ path: string }>("/api/candidate/mitra/consume-handoff", { method: "POST", body: JSON.stringify({ code }) });
      if (!/^\/mitra\/[a-z0-9_-]+(?:\/[a-z0-9_-]+)*$/i.test(result.path)) throw new Error("invalid_destination");
      sessionStorage.removeItem(storedCode);
      if (active) { setDestination(result.path); setMessage("Your candidate account is verified."); }
    }
    void connect().catch(() => {
      if (active) setMessage("This link could not be verified. Check that you are signed into the same candidate account and open Mitra again from the app.");
    });
    return () => { active = false; };
  }, []);

  return <section className="mx-auto max-w-xl space-y-4 px-4 py-10">
    <h1 className="text-3xl font-semibold">Jobodaya Mitra</h1>
    <p role="status" className="text-sm text-ink-700">{message}</p>
    {needsSignIn && <Button href="/login?next=/mitra">Sign in</Button>}
    {destination && <Button href={destination}>Continue to Mitra</Button>}
  </section>;
}
