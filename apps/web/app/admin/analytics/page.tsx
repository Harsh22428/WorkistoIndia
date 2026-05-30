// Screen 38 — Analytics Module
"use client";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { api } from "@/lib/api";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  BarChart, Bar, PieChart, Pie, Cell, Legend,
} from "recharts";

const COLORS = ["#0b5fff", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6", "#ec4899"];

export default function AdminAnalytics() {
  const [days, setDays] = useState(30);
  const qs = `?days=${days}`;
  const summary = useQuery({ queryKey: ["a-summary", days], queryFn: () => api(`/api/analytics/summary${qs}`) });
  const users = useQuery({ queryKey: ["a-users", days], queryFn: () => api(`/api/analytics/users${qs}`) });
  const jobs = useQuery({ queryKey: ["a-jobs", days], queryFn: () => api(`/api/analytics/jobs${qs}`) });
  const apps = useQuery({ queryKey: ["a-apps", days], queryFn: () => api(`/api/analytics/applications${qs}`) });
  const rev = useQuery({ queryKey: ["a-rev", days], queryFn: () => api(`/api/analytics/revenue${qs}`) });
  const revByType = useQuery({ queryKey: ["a-rev-type", days], queryFn: () => api(`/api/analytics/revenue/by-type${qs}`) });
  const funnel = useQuery({ queryKey: ["a-funnel", days], queryFn: () => api(`/api/analytics/funnel${qs}`) });
  const topJobs = useQuery({ queryKey: ["a-top-jobs"], queryFn: () => api(`/api/analytics/top-jobs?limit=8`) });

  const s = summary.data?.data;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Analytics</h1>
        <select className="input max-w-[140px]" value={days} onChange={(e) => setDays(Number(e.target.value))}>
          <option value={7}>Last 7 days</option>
          <option value={30}>Last 30 days</option>
          <option value={90}>Last 90 days</option>
          <option value={365}>Last year</option>
        </select>
      </div>

      <div className="grid gap-3 md:grid-cols-3 lg:grid-cols-6">
        <KPI label="New candidates" value={s?.new_candidates ?? 0} />
        <KPI label="New employers" value={s?.new_employers ?? 0} />
        <KPI label="Jobs posted" value={s?.jobs_posted ?? 0} />
        <KPI label="Applications" value={s?.applications ?? 0} />
        <KPI label="Hires" value={s?.hires ?? 0} />
        <KPI label="Revenue" value={`₹${(s?.revenue ?? 0).toLocaleString("en-IN")}`} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="New users per day">
          <ChartBox>
            <LineChart data={users.data?.data ?? []}>
              <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
              <XAxis dataKey="day" fontSize={11} />
              <YAxis fontSize={11} />
              <Tooltip />
              <Legend />
              <Line type="monotone" dataKey="new_candidates" stroke="#0b5fff" dot={false} />
              <Line type="monotone" dataKey="new_employers" stroke="#10b981" dot={false} />
            </LineChart>
          </ChartBox>
        </Card>

        <Card title="Revenue per day">
          <ChartBox>
            <LineChart data={rev.data?.data ?? []}>
              <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
              <XAxis dataKey="day" fontSize={11} />
              <YAxis fontSize={11} />
              <Tooltip />
              <Line type="monotone" dataKey="revenue" stroke="#f59e0b" dot={false} />
            </LineChart>
          </ChartBox>
        </Card>

        <Card title="Jobs & applications per day">
          <ChartBox>
            <BarChart data={(jobs.data?.data ?? []).map((j: any, i: number) => ({
              day: j.day,
              jobs_posted: j.jobs_posted,
              applications: apps.data?.data?.[i]?.applications ?? 0,
            }))}>
              <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
              <XAxis dataKey="day" fontSize={11} />
              <YAxis fontSize={11} />
              <Tooltip />
              <Legend />
              <Bar dataKey="jobs_posted" fill="#0b5fff" />
              <Bar dataKey="applications" fill="#10b981" />
            </BarChart>
          </ChartBox>
        </Card>

        <Card title="Revenue by payment type">
          <ChartBox>
            <PieChart>
              <Tooltip />
              <Legend />
              <Pie
                data={revByType.data?.data ?? []}
                dataKey="amount"
                nameKey="payment_type"
                outerRadius={90}
                label
              >
                {(revByType.data?.data ?? []).map((_: any, i: number) => (
                  <Cell key={i} fill={COLORS[i % COLORS.length]} />
                ))}
              </Pie>
            </PieChart>
          </ChartBox>
        </Card>

        <Card title="Application funnel">
          <ChartBox>
            <BarChart data={funnel.data?.data ?? []} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
              <XAxis type="number" fontSize={11} />
              <YAxis type="category" dataKey="stage" fontSize={11} width={90} />
              <Tooltip />
              <Bar dataKey="count" fill="#8b5cf6" />
            </BarChart>
          </ChartBox>
        </Card>

        <Card title="Top jobs by applications">
          <div className="max-h-[300px] overflow-auto text-sm">
            <table className="w-full">
              <thead className="text-left text-xs uppercase text-gray-500">
                <tr><th className="py-1">Title</th><th>Company</th><th className="text-right">Apps</th></tr>
              </thead>
              <tbody>
                {(topJobs.data?.data ?? []).map((j: any) => (
                  <tr key={j.id} className="border-t">
                    <td className="py-1">{j.job_title}</td>
                    <td className="text-gray-600">{j.employers?.company_name ?? "—"}</td>
                    <td className="text-right">{j.application_count ?? 0}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </div>
  );
}

function KPI({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="card">
      <div className="text-xs uppercase tracking-wide text-gray-500">{label}</div>
      <div className="mt-1 text-xl font-bold">{value}</div>
    </div>
  );
}
function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="card">
      <div className="mb-2 font-semibold">{title}</div>
      {children}
    </div>
  );
}
function ChartBox({ children }: { children: React.ReactElement }) {
  return (
    <div style={{ width: "100%", height: 260 }}>
      <ResponsiveContainer>{children}</ResponsiveContainer>
    </div>
  );
}
