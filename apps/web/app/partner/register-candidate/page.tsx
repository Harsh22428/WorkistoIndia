// Screen 27
"use client";
import { useMutation } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useState } from "react";

export default function RegCand() {
  const [f, setF] = useState({ name: "", email: "", mobile: "", skills: "", location: "" });
  const [msg, setMsg] = useState("");
  const go = useMutation({
    mutationFn: () => api("/api/partner/register-candidate", { method: "POST", body: JSON.stringify({
      ...f, skills: f.skills.split(",").map((s) => s.trim()).filter(Boolean),
    }) }),
    onSuccess: () => { setMsg("Registered ✓ commission credited"); setF({ name: "", email: "", mobile: "", skills: "", location: "" }); },
    onError: (e: any) => setMsg(e.message),
  });
  return (
    <form className="card space-y-3 max-w-lg" onSubmit={(e) => { e.preventDefault(); go.mutate(); }}>
      <h1 className="text-xl font-bold">Register Candidate</h1>
      <input className="input" placeholder="Name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required />
      <input className="input" placeholder="Mobile" value={f.mobile} onChange={(e) => setF({ ...f, mobile: e.target.value })} required />
      <input className="input" placeholder="Email" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} required />
      <input className="input" placeholder="Skills (comma-sep)" value={f.skills} onChange={(e) => setF({ ...f, skills: e.target.value })} />
      <input className="input" placeholder="Location" value={f.location} onChange={(e) => setF({ ...f, location: e.target.value })} />
      <button className="btn-primary">Register Candidate</button>
      {msg && <div className="text-sm">{msg}</div>}
    </form>
  );
}
