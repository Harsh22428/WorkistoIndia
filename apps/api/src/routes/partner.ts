import { Router } from "express";
import { authJwt, requireRole } from "../middleware/auth";
import { supabaseAdmin } from "../lib/supabase";
import { HttpError } from "../middleware/error";
import {
  PartnerRegisterCandidateSchema,
  PartnerEmployerLeadSchema,
  PartnerWithdrawSchema,
} from "@workisto/shared";
import { recordCommission } from "../services/commission";

const r = Router();
r.use(authJwt, requireRole("registration_partner", "bd_partner"));

r.get("/dashboard", async (req, res, next) => {
  try {
    const admin = supabaseAdmin();
    const [{ count: candidates }, { count: employers }, { count: placements }, commQ] = await Promise.all([
      admin.from("users").select("*", { count: "exact", head: true }).eq("referred_by", req.user!.id).eq("role", "candidate"),
      admin.from("users").select("*", { count: "exact", head: true }).eq("referred_by", req.user!.id).eq("role", "employer"),
      admin.from("partner_commissions").select("*", { count: "exact", head: true }).eq("partner_id", req.user!.id).eq("event_type", "placement"),
      admin.from("partner_commissions").select("amount, status").eq("partner_id", req.user!.id),
    ]);
    const earned = (commQ.data ?? []).reduce((s: number, c: any) => s + Number(c.amount), 0);
    const pending = (commQ.data ?? []).filter((c: any) => c.status === "pending").reduce((s: number, c: any) => s + Number(c.amount), 0);
    res.json({
      candidates_registered: candidates,
      employers_added: employers,
      placements,
      commission_earned: earned,
      pending_balance: pending,
      referral_code: `REF${req.user!.id}`,
    });
  } catch (e) { next(e); }
});

r.post("/register-candidate", async (req, res, next) => {
  try {
    const input = PartnerRegisterCandidateSchema.parse(req.body);
    const admin = supabaseAdmin();
    const { data: authUser } = await admin.auth.admin.createUser({
      email: input.email, phone: input.mobile, email_confirm: true,
      password: Math.random().toString(36).slice(2) + "Aa1!",
      user_metadata: { name: input.name, role: "candidate" },
    });
    const { data: user } = await admin.from("users").insert({
      auth_id: authUser.user?.id, name: input.name, email: input.email, mobile: input.mobile,
      role: "candidate", referred_by: req.user!.id,
    }).select().single();
    const { data: cp } = await admin.from("candidate_profiles").insert({
      user_id: user!.id, skills: input.skills, current_location: input.location, credits: 5,
    }).select("id").single();
    if (cp?.id) {
      await admin.from("candidate_credit_ledger").insert({
        candidate_id: cp.id, delta: 5, reason: "signup_bonus",
      });
    }
    await recordCommission(req.user!.id, "candidate_registration", user!.id);
    res.status(201).json({ user });
  } catch (e) { next(e); }
});

r.post("/add-employer-lead", async (req, res, next) => {
  try {
    const input = PartnerEmployerLeadSchema.parse(req.body);
    // Employer leads land in the unified activity_log so the /superadmin ARC
    // oversight screen sees them (previously written to admin_activity_log and
    // invisible to the superadmin console).
    const { data } = await supabaseAdmin().from("activity_log").insert({
      actor_id: req.user!.id, actor_role: req.user!.role, action: "partner.employer_lead",
      target_type: "lead", meta: input,
    }).select().single();
    res.status(201).json({ lead: data });
  } catch (e) { next(e); }
});

r.get("/commissions", async (req, res, next) => {
  try {
    const { data } = await supabaseAdmin().from("partner_commissions").select("*").eq("partner_id", req.user!.id).order("created_at", { ascending: false });
    res.json({ commissions: data });
  } catch (e) { next(e); }
});

r.post("/withdraw", async (req, res, next) => {
  try {
    const input = PartnerWithdrawSchema.parse(req.body);
    const admin = supabaseAdmin();

    // Server-side balance guard: a partner may never request more than
    // (total commissions earned − payouts already requested/approved/paid).
    // Without this, the amount is fully client-controlled — a partner could
    // request an arbitrary payout. The admin approval step is a backstop, not
    // a substitute for this check.
    const [commQ, payoutQ] = await Promise.all([
      admin.from("partner_commissions").select("amount").eq("partner_id", req.user!.id),
      admin.from("partner_payouts").select("amount, status").eq("partner_id", req.user!.id),
    ]);
    const earned = (commQ.data ?? []).reduce((s: number, c: any) => s + Number(c.amount), 0);
    const drawn = (payoutQ.data ?? [])
      .filter((p: any) => p.status !== "rejected")
      .reduce((s: number, p: any) => s + Number(p.amount), 0);
    const available = earned - drawn;

    if (input.amount <= 0) throw new HttpError(400, "invalid_amount");
    if (input.amount > available) throw new HttpError(400, "insufficient_balance");

    const { data } = await admin.from("partner_payouts").insert({
      partner_id: req.user!.id, amount: input.amount, bank_details: input.bank_details,
    }).select().single();
    res.status(201).json({ payout: data });
  } catch (e) { next(e); }
});

export default r;
