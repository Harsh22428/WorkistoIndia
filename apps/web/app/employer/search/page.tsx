// Screen 22 — Candidate Search
"use client";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useState } from "react";

export default function EmpSearch() {
  const [f, setF] = useState({ skills: "", location: "", min_exp: "" });
  const qs = new URLSearchParams(Object.entries(f).filter(([, v]) => v) as any).toString();
  const { data } = useQuery({ queryKey: ["emp-search", qs], queryFn: () => api(`/api/employer/search-candidates?${qs}`) });
  return (
    <div className="space-y-3">
      <div className="card grid gap-3 md:grid-cols-3">
        <input className="input" placeholder="skills (comma-sep)" value={f.skills} onChange={(e) => setF({ ...f, skills: e.target.value })} />
        <input className="input" placeholder="location" value={f.location} onChange={(e) => setF({ ...f, location: e.target.value })} />
        <input className="input" type="number" placeholder="min experience" value={f.min_exp} onChange={(e) => setF({ ...f, min_exp: e.target.value })} />
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        {(data?.candidates ?? []).map((c: any) => (
          <div key={c.id} className="card">
            <div className="font-semibold">{c.users?.name}</div>
            <div className="text-sm text-gray-600">{c.experience_years} yrs • {c.current_location}</div>
            <div className="mt-1 text-xs">{(c.skills ?? []).join(", ")}</div>
            {c.boost_status && <span className="badge bg-yellow-100 text-yellow-700">Boosted</span>}
            <button className="btn-primary mt-2">Contact (1 credit)</button>
          </div>
        ))}
      </div>
    </div>
  );
}
