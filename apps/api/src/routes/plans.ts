import { Router } from "express";
import { supabaseAdmin } from "../lib/supabase";

const r = Router();

r.get("/", async (req, res, next) => {
  try {
    const { plan_type } = req.query;
    let q = supabaseAdmin().from("plans").select("*").eq("active", true).order("price");
    if (plan_type) q = q.eq("plan_type", plan_type as string);
    const { data, error } = await q;
    if (error) throw error;
    res.json({ plans: data });
  } catch (e) { next(e); }
});

export default r;
