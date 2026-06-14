import { Router } from "express";
import { AssistedHiringLeadSchema } from "@workisto/shared";
import { supabaseAdmin } from "../lib/supabase";
import { authJwt, requireAdmin } from "../middleware/auth";

const r = Router();

// Pricing v2 — Assisted Hiring "Contact Us" (employer) and the ₹999 candidate
// assisted plan both land here. Public on purpose: a prospect can submit before
// signing up. If a valid token is present we attach the user id for context.
r.post("/assisted-hiring", async (req, res, next) => {
  try {
    const input = AssistedHiringLeadSchema.parse(req.body);
    const admin = supabaseAdmin();

    // Best-effort: resolve the caller if they happen to be logged in.
    let userId: number | null = null;
    const hdr = req.headers.authorization ?? "";
    const token = hdr.startsWith("Bearer ") ? hdr.slice(7) : null;
    if (token) {
      try {
        const { data: authData } = await admin.auth.getUser(token);
        if (authData?.user) {
          const { data: u } = await admin.from("users").select("id").eq("auth_id", authData.user.id).maybeSingle();
          userId = u?.id ?? null;
        }
      } catch { /* ignore — anonymous lead */ }
    }

    const { data, error } = await admin.from("assisted_hiring_leads").insert({
      user_id: userId,
      side: input.side,
      name: input.name,
      company: input.company ?? null,
      mobile: input.mobile,
      email: input.email ?? null,
      message: input.message ?? null,
    }).select("id").single();
    if (error) throw error;

    // Notify admins so sales can follow up.
    const { data: admins } = await admin.from("users").select("id").eq("role", "admin");
    if (admins?.length) {
      await admin.from("notifications").insert(admins.map((a: any) => ({
        user_id: a.id,
        title: "New Assisted Hiring lead",
        message: `${input.name}${input.company ? ` (${input.company})` : ""} — ${input.mobile}. Side: ${input.side}.`,
        notification_type: "system",
      })));
    }

    res.status(201).json({ ok: true, id: data.id });
  } catch (e) { next(e); }
});

// Admin: list leads for follow-up.
r.get("/admin", authJwt, requireAdmin(), async (_req, res, next) => {
  try {
    const { data } = await supabaseAdmin()
      .from("assisted_hiring_leads").select("*").order("created_at", { ascending: false }).limit(500);
    res.json({ leads: data });
  } catch (e) { next(e); }
});

export default r;
