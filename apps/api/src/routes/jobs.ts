import { Router } from "express";
import { supabaseAdmin } from "../lib/supabase";
import { JobSearchSchema } from "@workisto/shared";

const r = Router();

// Public list with filters
r.get("/", async (req, res, next) => {
  try {
    const q = JobSearchSchema.parse(req.query);
    const admin = supabaseAdmin();
    let query = admin
      .from("jobs")
      .select("*, employers(company_name, company_logo, verification_status)", { count: "exact" })
      .eq("status", "active");

    if (q.q) query = query.ilike("job_title", `%${q.q}%`);
    if (q.location) query = query.ilike("location", `%${q.location}%`);
    if (q.salary_min) query = query.gte("salary_max", q.salary_min);
    if (q.salary_max) query = query.lte("salary_min", q.salary_max);
    if (q.experience !== undefined) query = query.lte("experience_required", q.experience);
    if (q.job_type) query = query.eq("job_type", q.job_type);

    const from = (q.page - 1) * q.limit;
    const { data, count, error } = await query.range(from, from + q.limit - 1).order("created_at", { ascending: false });
    if (error) throw error;
    res.json({ jobs: data, total: count, page: q.page, limit: q.limit });
  } catch (e) { next(e); }
});

r.get("/featured", async (_req, res, next) => {
  try {
    const { data, error } = await supabaseAdmin()
      .from("jobs")
      .select("*, employers(company_name, company_logo)")
      .eq("status", "active")
      .eq("featured_status", true)
      .order("created_at", { ascending: false })
      .limit(12);
    if (error) throw error;
    res.json({ jobs: data });
  } catch (e) { next(e); }
});

r.get("/:id", async (req, res, next) => {
  try {
    const { data, error } = await supabaseAdmin()
      .from("jobs")
      .select("*, employers(company_name, company_logo, company_description, website, location, verification_status)")
      .eq("id", req.params.id)
      .single();
    if (error) throw error;
    res.json({ job: data });
  } catch (e) { next(e); }
});

export default r;
