// Screen 23 — Interview Scheduling
"use client";
import { useMutation } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useState } from "react";

export default function Interviews() {
  const [f, setF] = useState({ candidate_id: "", application_id: "", date: "", mode: "online", location: "", link: "" });
  const schedule = useMutation({
    mutationFn: () => api("/api/employer/schedule-interview", { method: "POST", body: JSON.stringify({
      ...f, candidate_id: Number(f.candidate_id), application_id: Number(f.application_id),
    }) }),
  });
  return (
    <form className="card space-y-3 max-w-lg" onSubmit={(e) => { e.preventDefault(); schedule.mutate(); }}>
      <h1 className="text-xl font-bold">Schedule Interview</h1>
      <input className="input" placeholder="Candidate ID" value={f.candidate_id} onChange={(e) => setF({ ...f, candidate_id: e.target.value })} />
      <input className="input" placeholder="Application ID" value={f.application_id} onChange={(e) => setF({ ...f, application_id: e.target.value })} />
      <input className="input" type="datetime-local" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} />
      <select className="input" value={f.mode} onChange={(e) => setF({ ...f, mode: e.target.value })}>
        <option value="online">Online</option><option value="offline">Offline</option><option value="phone">Phone</option>
      </select>
      <input className="input" placeholder="Location" value={f.location} onChange={(e) => setF({ ...f, location: e.target.value })} />
      <input className="input" placeholder="Meet link" value={f.link} onChange={(e) => setF({ ...f, link: e.target.value })} />
      <button className="btn-primary">Schedule</button>
      {schedule.isSuccess && <div className="text-green-700 text-sm">Scheduled & candidate notified.</div>}
    </form>
  );
}
