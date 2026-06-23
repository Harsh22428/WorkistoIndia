import { supabaseAdmin } from "../lib/supabase";
import { candidatePlanFlagMap } from "./entitlements";

type BotState = "idle" | "await_city" | "await_action" | "await_apply_name";
type BotMode = "jobs" | "walkin" | "alert";

interface SessionContext {
  city?: string;
  job_ids?: number[];
  selected_job_id?: number;
  mode?: BotMode;
}

// Reuse provider config from env — mirrors sendWhatsApp in notifications.ts
async function replyWA(phone: string, body: string) {
  const provider = process.env.WHATSAPP_PROVIDER;
  if (provider === "twilio" && process.env.TWILIO_ACCOUNT_SID) {
    const { default: twilio } = await import("twilio");
    const client = twilio(process.env.TWILIO_ACCOUNT_SID!, process.env.TWILIO_AUTH_TOKEN!);
    await client.messages.create({ from: process.env.TWILIO_WHATSAPP_FROM!, to: `whatsapp:${phone}`, body });
  } else if (provider === "wati" && process.env.WATI_API_URL) {
    await fetch(`${process.env.WATI_API_URL}/sendSessionMessage`, {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.WATI_API_TOKEN}`, "Content-Type": "application/json" },
      body: JSON.stringify({ phone, messageText: body }),
    });
  }
}

async function getSession(phone: string): Promise<{ state: BotState; context: SessionContext }> {
  const { data } = await supabaseAdmin()
    .from("whatsapp_sessions")
    .select("state, context")
    .eq("phone", phone)
    .maybeSingle();
  return { state: (data?.state ?? "idle") as BotState, context: (data?.context ?? {}) as SessionContext };
}

async function setSession(phone: string, state: BotState, context: SessionContext) {
  await supabaseAdmin().from("whatsapp_sessions").upsert(
    { phone, state, context, updated_at: new Date().toISOString() },
    { onConflict: "phone" }
  );
}

async function resetSession(phone: string) {
  await setSession(phone, "idle", {});
}

async function fetchJobs(city: string, walkInOnly = false) {
  let query = supabaseAdmin()
    .from("jobs")
    .select("id, job_title, location, salary_range, employers(company_name), walkin_start_date, walkin_venue")
    .eq("status", "active")
    .eq("hidden_by_plan", false)  // hide jobs whose employer plan lapsed (consistent with public listings)
    .ilike("location", `%${city}%`)
    .order("created_at", { ascending: false })
    .limit(3);
  if (walkInOnly) query = (query as any).eq("job_type", "walk_in");
  const { data } = await query;
  return data ?? [];
}

function formatJobList(jobs: any[], showWalkin = false): string {
  if (!jobs.length) return "";
  return jobs.map((j, i) => {
    const company = (j.employers as any)?.company_name ?? "";
    const salary = j.salary_range ? ` (${j.salary_range})` : "";
    const walkin = showWalkin && j.walkin_start_date ? `\n   📅 ${j.walkin_start_date}` : "";
    const venue = showWalkin && j.walkin_venue ? `\n   📍 ${j.walkin_venue}` : "";
    return `${i + 1}. *${j.job_title}* at ${company}${salary}${walkin}${venue}`;
  }).join("\n\n");
}

const MENU =
  `📋 *WorkistoIndia Bot*\n\n` +
  `Reply with:\n` +
  `• *JOB* — find jobs in your city\n` +
  `• *WALKIN* — walk-in drives near you\n` +
  `• *ALERT* — daily job alerts\n` +
  `• *STOP* — unsubscribe from alerts\n` +
  `• *HELP* — show this menu`;

export async function handleIncoming(phone: string, text: string) {
  const msg = text.trim().toUpperCase();
  const admin = supabaseAdmin();

  if (msg === "HELP" || msg === "मदद") {
    await replyWA(phone, MENU);
    await resetSession(phone);
    return;
  }

  if (msg === "STOP") {
    await admin.from("whatsapp_sessions").delete().eq("phone", phone);
    await admin.from("whatsapp_alert_subscriptions").update({ active: false }).eq("phone", phone);
    await replyWA(phone, "You've been unsubscribed from all job alerts. Text JOB anytime to browse jobs again.");
    return;
  }

  if (msg === "JOB" || msg === "JOBS" || msg === "नौकरी") {
    await replyWA(phone, "Which city are you looking for jobs in? Reply with your city name.");
    await setSession(phone, "await_city", { mode: "jobs" });
    return;
  }

  if (msg === "WALKIN" || msg === "वॉक-इन") {
    await replyWA(phone, "Which city are you looking for walk-in drives in? Reply with your city name.");
    await setSession(phone, "await_city", { mode: "walkin" });
    return;
  }

  if (msg === "ALERT" || msg === "अलर्ट") {
    await replyWA(phone, "Which city do you want daily job alerts for? Reply with your city name.");
    await setSession(phone, "await_city", { mode: "alert" });
    return;
  }

  const { state, context } = await getSession(phone);

  if (state === "await_city") {
    const city = text.trim();
    const mode = context.mode ?? "jobs";

    if (mode === "alert") {
      await admin.from("whatsapp_alert_subscriptions").upsert(
        { phone, city, active: true, updated_at: new Date().toISOString() },
        { onConflict: "phone" }
      );
      await replyWA(phone, `✅ Subscribed! You'll get 3 job alerts every morning for *${city}*.\n\nReply STOP to unsubscribe.`);
      await resetSession(phone);
      return;
    }

    const walkInOnly = mode === "walkin";
    const jobs = await fetchJobs(city, walkInOnly);
    const typeLabel = walkInOnly ? "walk-in drives" : "jobs";

    if (!jobs.length) {
      await replyWA(phone, `No ${typeLabel} found in *${city}* right now. Try a different city or reply JOB to search again.`);
      await resetSession(phone);
      return;
    }

    const list = formatJobList(jobs, walkInOnly);
    await replyWA(phone, `Here are the latest ${typeLabel} in *${city}*:\n\n${list}\n\nReply with the number (1, 2, or 3) to apply.`);
    await setSession(phone, "await_action", { city, job_ids: jobs.map((j) => j.id), mode });
    return;
  }

  if (state === "await_action") {
    const num = parseInt(msg, 10);
    const jobIds = context.job_ids ?? [];
    if (num >= 1 && num <= jobIds.length) {
      await replyWA(phone, `Great choice! 🎉\n\nSend your *name and phone number* to apply.\nFormat: _Name, Phone_\n\nOr reply *SKIP* to apply anonymously.`);
      await setSession(phone, "await_apply_name", { ...context, selected_job_id: jobIds[num - 1] });
    } else {
      await replyWA(phone, `Please reply with *1*, *2*, or *3* to select a job.\n\nOr type HELP for the menu.`);
    }
    return;
  }

  if (state === "await_apply_name") {
    const selectedJobId = context.selected_job_id;
    if (!selectedJobId) {
      await resetSession(phone);
      await replyWA(phone, "Something went wrong. Please type JOB to start again.");
      return;
    }

    if (msg === "SKIP") {
      await admin.from("whatsapp_leads").insert({ phone, job_id: selectedJobId, city: context.city ?? null, source: "whatsapp_bot" });
      await replyWA(phone, `✅ Your interest has been recorded!\n\nThe employer may reach out directly. Type JOB to browse more.`);
      await resetSession(phone);
      return;
    }

    const parts = text.split(",").map((p) => p.trim());
    if (parts.length < 2) {
      await replyWA(phone, `Please send your name and phone separated by a comma.\n\nExample: *Rahul Sharma, 9876543210*\n\nOr reply SKIP to apply anonymously.`);
      return;
    }

    const [name, candidatePhone] = parts;
    const { data: existingUser } = await admin.from("users").select("id").eq("mobile", candidatePhone).maybeSingle();

    if (existingUser) {
      await admin.from("applications").insert({
        candidate_id: existingUser.id,
        job_id: selectedJobId,
        application_status: "applied",
        applied_date: new Date().toISOString(),
        meta: { source: "whatsapp_bot" },
      });
    } else {
      await admin.from("whatsapp_leads").insert({
        name,
        phone: candidatePhone,
        job_id: selectedJobId,
        city: context.city ?? null,
        source: "whatsapp_bot",
      });
    }

    await replyWA(phone, `✅ Application submitted! 🎉\n\nHi *${name}*, your application has been sent to the employer.\n\nType JOB to find more opportunities.`);
    await resetSession(phone);
    return;
  }

  // Unknown message in idle state
  await replyWA(phone, MENU);
}

// Daily 9AM IST (04:00 UTC) digest for alert subscribers
export async function whatsappDailyAlertCron() {
  const admin = supabaseAdmin();
  const { data: subs } = await admin.from("whatsapp_alert_subscriptions").select("phone, city").eq("active", true);
  if (!subs?.length) return { sent: 0 };

  // WhatsApp Job Alert is a paid feature for REGISTERED candidates: a subscriber
  // whose phone maps to an account must hold the whatsapp_alert flag. Anonymous
  // bot subscribers (no account) keep getting alerts — that's the lead funnel.
  const phones = subs.map((s) => s.phone);
  const { data: users } = await admin.from("users").select("id, mobile").in("mobile", phones);
  const userByPhone = new Map<string, number>();
  for (const u of users ?? []) if ((u as any).mobile) userByPhone.set((u as any).mobile, (u as any).id);
  let alertOk = new Map<number, boolean>();
  if (users?.length) {
    const { data: profiles } = await admin.from("candidate_profiles")
      .select("user_id, current_plan_id, current_plan_expiry")
      .in("user_id", users.map((u: any) => u.id));
    alertOk = await candidatePlanFlagMap(admin, (profiles ?? []) as any, "whatsapp_alert");
  }
  const allowed = (phone: string) => {
    const uid = userByPhone.get(phone);
    return uid == null ? true : alertOk.get(uid) === true; // anonymous → allow; registered → require flag
  };

  let sent = 0;
  for (const sub of subs) {
    if (!allowed(sub.phone)) continue;
    try {
      const jobs = await fetchJobs(sub.city);
      if (!jobs.length) continue;
      const list = jobs.map((j, i) => {
        const company = (j.employers as any)?.company_name ?? "";
        const salary = j.salary_range ? ` (${j.salary_range})` : "";
        return `${i + 1}. ${j.job_title} at ${company}${salary}`;
      }).join("\n");
      await replyWA(sub.phone, `📋 *Today's jobs in ${sub.city}:*\n\n${list}\n\nReply 1, 2, or 3 to apply. Reply STOP to unsubscribe.`);
      sent++;
    } catch (e) {
      console.error("[whatsapp-alert] failed for", sub.phone, e);
    }
  }
  return { sent };
}
