import { Router } from "express";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import { RECRUITMENT_REPORT_REASONS } from "@workisto/shared";
import { supabaseAdmin } from "../lib/supabase";
import { authJwt, requireRole } from "../middleware/auth";
import { HttpError } from "../middleware/error";
import { sendTemplated } from "../services/notifications";

const r = Router();
r.use(authJwt, requireRole("candidate", "employer"));
r.use((_req, res, next) => { res.set("Cache-Control", "no-store"); next(); });
const chatEnabled = () => process.env.RECRUITMENT_CHAT_ENABLED === "true";
const invitationsEnabled = () => process.env.INTERNSHIP_INVITATIONS_ENABLED === "true";
const id = z.number().int().positive().safe();
const params = z.object({ id: z.coerce.number().int().positive().safe() });
const writeLimit = rateLimit({ windowMs: 60_000, max: 30, keyGenerator: (req) => String(req.user!.id), standardHeaders: true, legacyHeaders: false, message: { error: "too_many_requests" } });

r.get("/features", (_req, res) => res.json({ chat: chatEnabled(), internship_invites: invitationsEnabled() }));

async function thread(id: number, actor: number) {
  if (!chatEnabled()) throw new HttpError(404, "chat_unavailable");
  const { data, error } = await supabaseAdmin().rpc("recruitment_thread_access", { p_application: id, p_actor: actor }).maybeSingle<{
    recipient_id: number; can_send: boolean; blocked: boolean; blocked_by_me: boolean;
  }>();
  if (error) throw error;
  if (!data) throw new HttpError(404, "thread_unavailable");
  return data;
}

r.get("/applications/:id", async (req, res, next) => {
  try {
    const application = params.parse(req.params).id;
    const { before } = z.object({ before: z.coerce.number().int().positive().safe().optional() }).parse(req.query);
    const actor = req.user!.id;
    const access = await thread(application, actor);
    let query = supabaseAdmin().from("recruitment_messages").select("id,sender_id,body,created_at,read_at")
      .eq("application_id", application).order("id", { ascending: false }).limit(31);
    if (before) query = query.lt("id", before);
    const { data, error } = await query;
    if (error) throw error;
    const page = data.slice(0, 30);
    res.json({
      messages: page.reverse().map(({ sender_id, ...row }) => ({ ...row, mine: sender_id === actor })),
      next_before: data.length > 30 ? page[0].id : null,
      can_send: access.can_send && !access.blocked, blocked_by_me: access.blocked_by_me,
    });
  } catch (error) { next(error); }
});

r.post("/applications/:id/messages", writeLimit, async (req, res, next) => {
  try {
    const application = params.parse(req.params).id;
    const { request_id, body } = z.object({ request_id: z.string().uuid(), body: z.string().trim().min(1).max(1000) }).parse(req.body);
    if (!chatEnabled()) throw new HttpError(404, "chat_unavailable");
    const { data, error } = await supabaseAdmin().rpc("post_recruitment_message", { p_application: application, p_actor: req.user!.id, p_request: request_id, p_body: body });
    if (error) throw error;
    if (data?.error === "thread_unavailable") throw new HttpError(404, data.error);
    if (!data?.id) throw new HttpError(409, data?.error ?? "chat_read_only");
    await sendTemplated(data.recipient_id, "recruitment_message", { chat_application_id: application }, `recruitment-message:${data.id}`);
    res.status(201).json({ id: data.id });
  } catch (error) { next(error); }
});

r.put("/applications/:id/read", writeLimit, async (req, res, next) => {
  try {
    const application = params.parse(req.params).id;
    const { through } = z.object({ through: id }).parse(req.body);
    await thread(application, req.user!.id);
    const { error } = await supabaseAdmin().from("recruitment_messages").update({ read_at: new Date().toISOString() })
      .eq("application_id", application).neq("sender_id", req.user!.id).lte("id", through).is("read_at", null);
    if (error) throw error;
    res.json({ ok: true });
  } catch (error) { next(error); }
});

r.put("/applications/:id/block", writeLimit, async (req, res, next) => {
  try {
    const application = params.parse(req.params).id;
    const { blocked } = z.object({ blocked: z.boolean() }).parse(req.body);
    if (!chatEnabled()) throw new HttpError(404, "chat_unavailable");
    const { data, error } = await supabaseAdmin().rpc("set_recruitment_block", { p_application: application, p_actor: req.user!.id, p_blocked: blocked });
    if (error) throw error;
    if (!data) throw new HttpError(404, "thread_unavailable");
    res.json({ ok: true });
  } catch (error) { next(error); }
});

r.post("/applications/:id/report", writeLimit, async (req, res, next) => {
  try {
    const application = params.parse(req.params).id;
    const { message_id, reason } = z.object({ message_id: id, reason: z.enum(RECRUITMENT_REPORT_REASONS) }).parse(req.body);
    const actor = req.user!.id;
    await thread(application, actor);
    const admin = supabaseAdmin();
    const { data: message, error: lookup } = await admin.from("recruitment_messages").select("id").eq("application_id", application).eq("id", message_id).neq("sender_id", actor).maybeSingle();
    if (lookup) throw lookup;
    if (!message) throw new HttpError(404, "message_unavailable");
    const { error } = await admin.from("recruitment_message_reports").upsert({ message_id, reporter_id: actor, reason }, { onConflict: "message_id,reporter_id", ignoreDuplicates: true });
    if (error) throw error;
    res.json({ ok: true });
  } catch (error) { next(error); }
});

r.post("/internship-invitations", requireRole("employer"), writeLimit, async (req, res, next) => {
  try {
    if (!invitationsEnabled()) throw new HttpError(404, "invitations_unavailable");
    const { job_id, candidate_id } = z.object({ job_id: id, candidate_id: id }).parse(req.body);
    const { data, error } = await supabaseAdmin().rpc("send_internship_invite", { p_job: job_id, p_candidate: candidate_id, p_actor: req.user!.id });
    if (error) throw error;
    if (!data?.id) throw new HttpError(404, data?.error ?? "internship_unavailable");
    await sendTemplated(candidate_id, "internship_invitation", { job_id }, `internship-invitation:${data.id}`);
    res.status(201).json({ id: data.id });
  } catch (error) { next(error); }
});

export default r;
