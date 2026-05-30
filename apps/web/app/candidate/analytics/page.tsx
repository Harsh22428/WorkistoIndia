// Screen 15 — Candidate Analytics
"use client";
import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { api } from "@/lib/api";
import {
  BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from "recharts";

export default function CandidateAnalytics() {
  const views = useQuery({ queryKey: ["views"], queryFn: () => api("/api/candidate/profile-views") });
  const apps = useQuery({ queryKey: ["apps-ana"], queryFn: () => api("/api/candidate/applications") });

  const appRows = apps.data?.applications ?? [];
  const funnel = useMemo(() => {
    const counts: Record<string, number> = { applied: 0, viewed: 0, shortlisted: 0, rejected: 0, hired: 0 };
    for (const a of appRows) counts[a.application_status] = (counts[a.application_status] ?? 0) + 1;
    return [
      { stage: "Applied", count: appRows.length },
      { stage: "Viewed", count: counts.viewed + counts.shortlisted + counts.hired + counts.rejected },
      { stage: "Shortlisted", count: counts.shortlisted + counts.hired },
      { stage: "Hired", count: counts.hired },
    ];
  }, [appRows]);

  const appsOverTime = useMemo(() => bucketByDay(appRows.map((a: any) => a.applied_at ?? a.created_at)), [appRows]);
  const viewsOverTime = useMemo(() => bucketByDay((views.data?.rows ?? []).map((v: any) => v.created_at)), [views.data]);

  return (
    <div className="space-y-4">
      <div className="grid gap-3 md:grid-cols-5">
        <Stat label="Profile views" value={views.data?.total ?? 0} />
        <Stat label="Applications" value={appRows.length} />
        <Stat label="Shortlisted" value={funnel[2].count} />
        <Stat label="Hired" value={funnel[3].count} />
        <Stat label="Rejected" value={appRows.filter((a: any) => a.application_status === "rejected").length} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Application funnel">
          <Box>
            <BarChart data={funnel} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
              <XAxis type="number" fontSize={11} />
              <YAxis type="category" dataKey="stage" fontSize={11} width={100} />
              <Tooltip />
              <Bar dataKey="count" fill="#0b5fff" />
            </BarChart>
          </Box>
        </Card>
        <Card title="Profile views over time">
          <Box>
            <LineChart data={viewsOverTime}>
              <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
              <XAxis dataKey="day" fontSize={11} />
              <YAxis fontSize={11} />
              <Tooltip />
              <Line type="monotone" dataKey="count" stroke="#10b981" dot={false} />
            </LineChart>
          </Box>
        </Card>
        <Card title="Applications over time">
          <Box>
            <LineChart data={appsOverTime}>
              <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
              <XAxis dataKey="day" fontSize={11} />
              <YAxis fontSize={11} />
              <Tooltip />
              <Line type="monotone" dataKey="count" stroke="#f59e0b" dot={false} />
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
function Stat({ label, value }: { label: string; value: number }) {
  return <div className="card"><div className="text-xs uppercase text-gray-500">{label}</div><div className="mt-1 text-xl font-bold">{value}</div></div>;
}
function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return <div className="card"><div className="mb-2 font-semibold">{title}</div>{children}</div>;
}
function Box({ children }: { children: React.ReactElement }) {
  return <div style={{ width: "100%", height: 250 }}><ResponsiveContainer>{children}</ResponsiveContainer></div>;
}
