import { Router } from "express";
import { supabaseAdmin } from "../lib/supabase";
import { JobSearchSchema } from "@workisto/shared";
import { HttpError } from "../middleware/error";
import { publishedWalkInFilter } from "../services/jobPublication";

const r = Router();

// All sectors with live job counts
r.get("/sectors", async (_req, res, next) => {
  try {
    const admin = supabaseAdmin();
    const { data: sectors, error } = await admin
      .from("job_sectors")
      .select("id, slug, name_en, name_hi, icon, color_key, sort_order")
      .order("sort_order");
    if (error) throw error;

    // Count active jobs per sector
    const { data: counts } = await admin
      .from("jobs")
      .select("sector_id")
      .eq("status", "active")
      .not("sector_id", "is", null);

    const countMap: Record<number, number> = {};
    for (const row of counts ?? []) {
      if (row.sector_id) countMap[row.sector_id] = (countMap[row.sector_id] ?? 0) + 1;
    }

    res.json({
      sectors: (sectors ?? []).map((s) => ({ ...s, job_count: countMap[s.id] ?? 0 })),
    });
  } catch (e) { next(e); }
});

// All categories, flat, with their parent sector info. Powers the candidate
// "job type" picker (job types done previously / wanted) which needs the
// whole taxonomy up front to group by sector client-side and to hydrate
// saved category ids back into display names — unlike the employer
// post-job flow, which drills down sector -> category one request at a time.
r.get("/categories", async (_req, res, next) => {
  try {
    const admin = supabaseAdmin();
    const { data, error } = await admin
      .from("job_categories")
      .select("id, slug, name_en, name_hi, sort_order, job_sectors!inner(id, slug, name_en, icon)")
      .order("sort_order");
    if (error) throw error;
    const categories = (data ?? []).map((c: any) => ({
      id: c.id,
      slug: c.slug,
      name_en: c.name_en,
      name_hi: c.name_hi,
      sector_id: c.job_sectors?.id ?? null,
      sector_slug: c.job_sectors?.slug ?? null,
      sector_name: c.job_sectors?.name_en ?? null,
      sector_icon: c.job_sectors?.icon ?? null,
    }));
    res.json({ categories });
  } catch (e) { next(e); }
});

// Categories for a sector with live job counts
r.get("/sectors/:slug/categories", async (req, res, next) => {
  try {
    const admin = supabaseAdmin();
    const { data: sector, error: sErr } = await admin
      .from("job_sectors")
      .select("id")
      .eq("slug", req.params.slug)
      .single();
    if (sErr || !sector) { res.status(404).json({ error: "sector_not_found" }); return; }

    const { data: categories, error } = await admin
      .from("job_categories")
      .select("id, slug, name_en, name_hi, sort_order")
      .eq("sector_id", sector.id)
      .order("sort_order");
    if (error) throw error;

    const { data: counts } = await admin
      .from("jobs")
      .select("category_id")
      .eq("status", "active")
      .not("category_id", "is", null);

    const countMap: Record<number, number> = {};
    for (const row of counts ?? []) {
      if (row.category_id) countMap[row.category_id] = (countMap[row.category_id] ?? 0) + 1;
    }

    res.json({
      categories: (categories ?? []).map((c) => ({ ...c, job_count: countMap[c.id] ?? 0 })),
    });
  } catch (e) { next(e); }
});

// Job role autocomplete suggestions for a category
r.get("/categories/:slug/roles", async (req, res, next) => {
  try {
    const admin = supabaseAdmin();
    const { data: cat } = await admin
      .from("job_categories")
      .select("id")
      .eq("slug", req.params.slug)
      .single();
    if (!cat) { res.json({ roles: [] }); return; }

    const { data } = await admin
      .from("job_roles")
      .select("id, title_en, title_hi")
      .eq("category_id", cat.id)
      .order("title_en");
    res.json({ roles: data ?? [] });
  } catch (e) { next(e); }
});

// Keyword-driven role suggestions across the WHOLE taxonomy — powers the
// "type a job title, get matching roles" autocomplete on Post Job, without the
// employer first picking a sector/category. Each hit carries its parent
// category + sector so the form can auto-classify the job when one is chosen.
// The job_roles corpus is small (~100 rows), so a plain ILIKE + in-JS ranking
// is plenty; no full-text index needed. Matches EN and HI titles (bilingual).
r.get("/roles/search", async (req, res, next) => {
  try {
    const q = String(req.query.q ?? "").trim();
    if (q.length < 2) { res.json({ roles: [] }); return; }

    const admin = supabaseAdmin();
    const like = `%${q}%`;
    const { data, error } = await admin
      .from("job_roles")
      .select("id, title_en, title_hi, job_categories!inner(id, slug, name_en, job_sectors!inner(id, slug, name_en))")
      .or(`title_en.ilike.${like},title_hi.ilike.${like}`)
      .limit(24);
    if (error) throw error;

    const needle = q.toLowerCase();
    const roles = (data ?? [])
      .map((row: any) => {
        const cat = row.job_categories;
        const sec = cat?.job_sectors;
        return {
          id: row.id,
          title_en: row.title_en,
          title_hi: row.title_hi ?? null,
          category_id: cat?.id ?? null,
          category_slug: cat?.slug ?? null,
          category_name: cat?.name_en ?? null,
          sector_id: sec?.id ?? null,
          sector_slug: sec?.slug ?? null,
          sector_name: sec?.name_en ?? null,
        };
      })
      // Prefix matches rank above mid-string matches; then alphabetical.
      .sort((a, b) => {
        const ap = a.title_en.toLowerCase().startsWith(needle) ? 0 : 1;
        const bp = b.title_en.toLowerCase().startsWith(needle) ? 0 : 1;
        return ap - bp || a.title_en.localeCompare(b.title_en);
      })
      .slice(0, 8);

    res.json({ roles });
  } catch (e) { next(e); }
});

// Public list with filters (sector/category slugs supported)
r.get("/", async (req, res, next) => {
  try {
    const q = JobSearchSchema.parse(req.query);
    const admin = supabaseAdmin();
    const publicListings = (exact: boolean) => admin
      .from("jobs")
      .select(
        "*, employers(company_name, company_logo, verification_status), job_sectors(slug, name_en, icon), job_categories(slug, name_en)",
        exact ? { count: "exact" } : undefined,
      )
      .eq("status", "active")
      // Pricing v3: hide jobs whose employer's plan has lapsed.
      .eq("hidden_by_plan", false)
      // Exclude walk-ins whose end date has passed
      .or(publishedWalkInFilter());

    if (q.sort === "nearest" && q.lat != null && q.lng != null) {
      const { data, error } = await admin.rpc("published_nearby_job_page", {
        p_lat: q.lat, p_lng: q.lng, p_radius: q.radius_km, p_search: q.q || null, p_location: q.location || null,
        p_salary_min: q.salary_min ?? null, p_salary_max: q.salary_max ?? null, p_experience: q.experience ?? null,
        p_joining_urgency: q.joining_urgency ?? null, p_job_type: q.job_type ?? null, p_sector: q.sector || null, p_category: q.category || null, p_page: q.page, p_limit: q.limit,
      });
      if (error) throw error;
      const nearby = data.jobs as { id: number; distance_km: number }[];
      if (!nearby.length) { res.set("Cache-Control", "no-store").json({ jobs: [], total: data.total, page: q.page, limit: q.limit }); return; }
      const listings = await publicListings(false).in("id", nearby.map((job) => job.id));
      if (listings.error) throw listings.error;
      const rows = new Map(listings.data.map((job) => [job.id, job]));
      res.set("Cache-Control", "no-store").json({
        jobs: nearby.flatMap(({ id, distance_km }) => { const job = rows.get(id); return job ? [{ ...job, distance_km }] : []; }),
        total: data.total, page: q.page, limit: q.limit,
      });
      return;
    }

    let query = publicListings(true);

    if (q.q) query = query.ilike("job_title", `%${q.q}%`);
    if (q.location) query = query.ilike("location", `%${q.location}%`);
    if (q.salary_min != null) query = query.gte("salary_max", q.salary_min);
    if (q.salary_max != null) query = query.lte("salary_min", q.salary_max);
    if (q.experience !== undefined) query = query.lte("experience_required", q.experience);
    if (q.joining_urgency) query = query.eq("joining_urgency", q.joining_urgency);
    if (q.job_type) query = query.eq("job_type", q.job_type);

    // Sector/category filter by slug (join via subquery)
    if (q.sector) {
      const { data: sec } = await admin.from("job_sectors").select("id").eq("slug", q.sector).single();
      if (sec) query = query.eq("sector_id", sec.id);
      else { res.json({ jobs: [], total: 0, page: q.page, limit: q.limit }); return; }
    }
    if (q.category) {
      const { data: cat } = await admin.from("job_categories").select("id").eq("slug", q.category).single();
      if (cat) query = query.eq("category_id", cat.id);
      else { res.json({ jobs: [], total: 0, page: q.page, limit: q.limit }); return; }
    }

    const from = (q.page - 1) * q.limit;
    let orderedQuery = query.range(from, from + q.limit - 1);
    if (q.sort === "salary_desc") orderedQuery = orderedQuery.order("salary_max", { ascending: false, nullsFirst: false });
    else if (q.sort === "salary_asc") orderedQuery = orderedQuery.order("salary_min", { ascending: true });
    else orderedQuery = orderedQuery.order("created_at", { ascending: false });
    const { data, count, error } = await orderedQuery.order("id", { ascending: false });
    if (error) throw error;
    res.json({ jobs: data, total: count, page: q.page, limit: q.limit });
  } catch (e) { next(e); }
});

r.get("/featured", async (_req, res, next) => {
  try {
    const { data, error } = await supabaseAdmin()
      .from("jobs")
      .select("*, employers(company_name, company_logo), job_sectors(slug, name_en, icon)")
      .eq("status", "active")
      .eq("hidden_by_plan", false)
      .eq("featured_status", true)
      .or(publishedWalkInFilter())
      .order("created_at", { ascending: false })
      .limit(12);
    if (error) throw error;
    res.json({ jobs: data });
  } catch (e) { next(e); }
});

r.get("/:id", async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) throw new HttpError(400, "invalid_job_id");
    // Public endpoint: only expose ACTIVE jobs. Pending-approval, closed, and
    // expired jobs must not be readable by enumerating ids.
    const { data, error } = await supabaseAdmin()
      .from("jobs")
      .select("*, employers(company_name, company_logo, company_description, website, location, verification_status), job_sectors(slug, name_en, icon), job_categories(slug, name_en)")
      .eq("id", id)
      .eq("status", "active")
      .eq("hidden_by_plan", false)
      .or(publishedWalkInFilter())
      .maybeSingle();
    if (error) throw error;
    if (!data) throw new HttpError(404, "job_not_found");
    res.json({ job: data });
  } catch (e) { next(e); }
});

export default r;
