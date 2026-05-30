// Screen 17 — Company Profile
"use client";
import { useQuery, useMutation } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useEffect, useState } from "react";

export default function EmpProfile() {
  const { data, refetch } = useQuery({ queryKey: ["emp-profile"], queryFn: () => api("/api/employer/profile") });
  const [f, setF] = useState<any>({ company_name: "", industry: "", company_description: "", website: "", location: "", company_logo: "" });
  useEffect(() => { if (data?.employer) setF({ ...f, ...data.employer }); }, [data]);
  const save = useMutation({ mutationFn: () => api("/api/employer/profile", { method: "PUT", body: JSON.stringify(f) }), onSuccess: () => refetch() });
  return (
    <form className="card space-y-3" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-bold">Company Profile</h1>
        <div className="rounded-xl bg-amber-50 px-3 py-2 text-sm">
          <span className="text-gray-500">Credits</span> <b className="ml-1 text-base">{data?.employer?.credits ?? 0}</b>
        </div>
      </div>
      {data?.employer?.verification_status === "verified" && <span className="badge bg-green-100 text-green-800">✓ Verified</span>}
      <div><div className="label">Company name</div><input className="input" value={f.company_name ?? ""} onChange={(e) => setF({ ...f, company_name: e.target.value })} required /></div>
      <div><div className="label">Industry</div><input className="input" value={f.industry ?? ""} onChange={(e) => setF({ ...f, industry: e.target.value })} /></div>
      <div><div className="label">Description</div><textarea className="input" rows={4} value={f.company_description ?? ""} onChange={(e) => setF({ ...f, company_description: e.target.value })} /></div>
      <div className="grid gap-3 md:grid-cols-2">
        <div><div className="label">Website</div><input className="input" value={f.website ?? ""} onChange={(e) => setF({ ...f, website: e.target.value })} /></div>
        <div><div className="label">Location</div><input className="input" value={f.location ?? ""} onChange={(e) => setF({ ...f, location: e.target.value })} /></div>
      </div>
      <div><div className="label">Logo URL</div><input className="input" value={f.company_logo ?? ""} onChange={(e) => setF({ ...f, company_logo: e.target.value })} /></div>
      <button className="btn-primary">Save</button>
    </form>
  );
}
