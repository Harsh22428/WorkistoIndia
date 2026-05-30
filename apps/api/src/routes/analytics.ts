import { Router } from "express";
import { z } from "zod";
import { authJwt, requireAdmin } from "../middleware/auth";
import { supabaseAdmin } from "../lib/supabase";

const r = Router();
r.use(authJwt, requireAdmin());

const RangeSchema = z.object({
  from: z.string().optional(),
  to: z.string().optional(),
  days: z.coerce.number().int().min(1).max(365).optional(),
});

function resolveRange(q: any): { fromISO: string; toISO: string } {
  const parsed = RangeSchema.parse(q);
  const now = new Date();
  const to = parsed.to ? new Date(parsed.to) : now;
  const from = parsed.from
    ? new Date(parsed.from)
    : new Date(to.getTime() - (parsed.days ?? 30) * 24 * 3600 * 1000);
  return { fromISO: from.toISOString().slice(0, 10), toISO: to.toISOString().slice(0, 10) };
}

async function daily(col: string, range: { fromISO: string; toISO: string }) {
  const { data, error } = await supabaseAdmin()
    .from("analytics_daily")
    .select(`day, ${col}`)
    .gte("day", range.fromISO)
    .lte("day", range.toISO)
    .order("day");
  if (error) throw error;
  return data ?? [];
}

r.get("/users", async (req, res, next) => {
  try {
    const range = resolveRange(req.query);
    const { data, error } = await supabaseAdmin()
      .from("analytics_daily")
      .select("day, new_candidates, new_employers")
      .gte("day", range.fromISO)
      .lte("day", range.toISO)
      .order("day");
    if (error) throw error;
    res.json({ data });
  } catch (e) { next(e); }
});

r.get("/jobs", async (req, res, next) => {
  try {
    const range = resolveRange(req.query);
    res.json({ data: await daily("jobs_posted", range) });
  } catch (e) { next(e); }
});

r.get("/applications", async (req, res, next) => {
  try {
    const range = resolveRange(req.query);
    res.json({ data: await daily("applications", range) });
  } catch (e) { next(e); }
});

r.get("/revenue", async (req, res, next) => {
  try {
    const range = resolveRange(req.query);
    res.json({ data: await daily("revenue", range) });
  } catch (e) { next(e); }
});

r.get("/hires", async (req, res, next) => {
  try {
    const range = resolveRange(req.query);
    res.json({ data: await daily("hires", range) });
  } catch (e) { next(e); }
});

// Live aggregations (bypass the daily cache) — admin control-room views.

r.get("/revenue/by-type", async (req, res, next) => {
  try {
    const range = resolveRange(req.query);
    const { data, error } = await supabaseAdmin()
      .from("payments")
      .select("payment_type, amount, created_at")
      .eq("payment_status", "success")
      .gte("created_at", range.fromISO)
      .lte("created_at", `${range.toISO}T23:59:59Z`);
    if (error) throw error;
    const totals: Record<string, number> = {};
    for (const row of data ?? []) {
      totals[row.payment_type] = (totals[row.payment_type] ?? 0) + Number(row.amount);
    }
    const items = Object.entries(totals).map(([payment_type, amount]) => ({ payment_type, amount }));
    res.json({ data: items });
  } catch (e) { next(e); }
});

r.get("/revenue/by-month", async (req, res, next) => {
  try {
    const range = resolveRange(req.query);
    const { data, error } = await supabaseAdmin()
      .from("payments")
      .select("amount, created_at")
      .eq("payment_status", "success")
      .gte("created_at", range.fromISO)
      .lte("created_at", `${range.toISO}T23:59:59Z`);
    if (error) throw error;
    const totals: Record<string, number> = {};
    for (const row of data ?? []) {
      const d = new Date(row.created_at);
      const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
      totals[key] = (totals[key] ?? 0) + Number(row.amount);
    }
    const items = Object.entries(totals)
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([month, amount]) => ({ month, amount }));
    res.json({ data: items });
  } catch (e) { next(e); }
});

r.get("/top-jobs", async (req, res, next) => {
  try {
    const limit = Math.min(50, Number(req.query.limit ?? 10));
    const { data, error } = await supabaseAdmin()
      .from("jobs")
      .select("id, job_title, application_count, employers(company_name)")
      .order("application_count", { ascending: false })
      .limit(limit);
    if (error) throw error;
    res.json({ data });
  } catch (e) { next(e); }
});

r.get("/funnel", async (req, res, next) => {
  try {
    const range = resolveRange(req.query);
    const { data, error } = await supabaseAdmin()
      .from("applications")
      .select("application_status, applied_at")
      .gte("applied_at", range.fromISO)
      .lte("applied_at", `${range.toISO}T23:59:59Z`);
    if (error) throw error;
    const counts: Record<string, number> = {
      applied: 0, viewed: 0, shortlisted: 0, rejected: 0, hired: 0,
    };
    for (const row of data ?? []) {
      counts[row.application_status] = (counts[row.application_status] ?? 0) + 1;
    }
    // Funnel: applied is the total; other stages are subsets reached from applied.
    const applied = (data ?? []).length;
    res.json({
      data: [
        { stage: "applied", count: applied },
        { stage: "viewed", count: counts.viewed + counts.shortlisted + counts.hired + counts.rejected },
        { stage: "shortlisted", count: counts.shortlisted + counts.hired },
        { stage: "hired", count: counts.hired },
      ],
    });
  } catch (e) { next(e); }
});

r.get("/summary", async (req, res, next) => {
  try {
    const range = resolveRange(req.query);
    const rows = await supabaseAdmin()
      .from("analytics_daily")
      .select("new_candidates, new_employers, jobs_posted, applications, hires, revenue")
      .gte("day", range.fromISO)
      .lte("day", range.toISO);
    const list = rows.data ?? [];
    const sum = (k: string) => list.reduce((s, r: any) => s + Number(r[k] ?? 0), 0);
    res.json({
      data: {
        range,
        new_candidates: sum("new_candidates"),
        new_employers: sum("new_employers"),
        jobs_posted: sum("jobs_posted"),
        applications: sum("applications"),
        hires: sum("hires"),
        revenue: sum("revenue"),
      },
    });
  } catch (e) { next(e); }
});

export default r;
