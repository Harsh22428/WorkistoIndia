// Screen 25 — Employer Analytics
"use client";
import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { api } from "@/lib/api";
import {
  BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from "recharts";

export default function EmpAna() {
  const jobs = useQuery({ queryKey: ["ana-jobs"], queryFn: () => api("/api/employer/jobs") });

  const list: any[] = jobs.data?.jobs ?? [];
  const byStatus = useMemo(() => {
    const m: Record<string, number> = { active: 0, closed: 0, expired: 0, pending_approval: 0 };
    list.forEach((j) => { m[j.status] = (m[j.status] ?? 0) + 1; });
    return Object.entries(m).map(([status, count]) => ({ status, count }));
  }, [list]);

  const topJobs = useMemo(
    () => [...list]
      .sort((a, b) => (b.application_count ?? 0) - (a.application_count ?? 0))
      .slice(0, 8)
      .map((j) => ({ name: truncate(j.job_title, 22), applications: j.application_count ?? 0 })),
    [list],
  );

  const postsOverTime = useMemo(
    () => bucketByDay(list.map((j) => j.created_at)),
    [list],
  );

  const totalApps = list.reduce((s, j) => s + (j.application_count ?? 0), 0);

  return (
    <div className="space-y-4">
      <div className="grid gap-3 md:grid-cols-5">
        <Stat label="Jobs posted" value={list.length} />
        <Stat label="Active" value={list.filter((j) => j.status === "active").length} />
        <Stat label="Closed" value={list.filter((j) => j.status === "closed").length} />
        <Stat label="Pending" value={list.filter((j) => j.status === "pending_approval").length} />
        <Stat label="Applications" value={totalApps} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Jobs by status">
          <Box>
            <BarChart data={byStatus}>
              <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
              <XAxis dataKey="status" fontSize={11} />
              <YAxis fontSize={11} />
              <Tooltip />
              <Bar dataKey="count" fill="#0b5fff" />
            </BarChart>
          </Box>
        </Card>
        <Card title="Top jobs by applications">
          <Box>
            <BarChart data={topJobs} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
              <XAxis type="number" fontSize={11} />
              <YAxis type="category" dataKey="name" fontSize={11} width={130} />
              <Tooltip />
              <Bar dataKey="applications" fill="#10b981" />
            </BarChart>
          </Box>
        </Card>
        <Card title="Posts over time">
          <Box>
            <LineChart data={postsOverTime}>
              <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
              <XAxis dataKey="day" fontSize={11} />
              <YAxis fontSize={11} />
              <Tooltip />
              <Legend />
              <Line type="monotone" dataKey="count" name="posts" stroke="#f59e0b" dot={false} />
            </LineChart>
          </Box>
        </Card>
      </div>
    </div>
  );
}

function bucketByDay(isoDates: (string | null | undefined)[]): { day: string; count: number }[] {
  const m: Record<string, number> = {};
  for (const d of isoDates) {
    if (!d) continue;
    const day = new Date(d).toISOString().slice(0, 10);
    m[day] = (m[day] ?? 0) + 1;
  }
  return Object.entries(m).sort(([a], [b]) => (a < b ? -1 : 1)).map(([day, count]) => ({ day, count }));
}
function truncate(s: string, n: number) { return s && s.length > n ? s.slice(0, n - 1) + "…" : s; }
function Stat({ label, value }: { label: string; value: number }) {
  return <div className="card"><div className="text-xs uppercase text-gray-500">{label}</div><div className="mt-1 text-xl font-bold">{value}</div></div>;
}
function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return <div className="card"><div className="mb-2 font-semibold">{title}</div>{children}</div>;
}
function Box({ children }: { children: React.ReactElement }) {
  return <div style={{ width: "100%", height: 260 }}><ResponsiveContainer>{children}</ResponsiveContainer></div>;
}
