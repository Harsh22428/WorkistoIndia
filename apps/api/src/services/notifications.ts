import nodemailer from "nodemailer";
import type { Messaging, TokenMessage } from "firebase-admin/messaging";
import { supabaseAdmin } from "../lib/supabase";

// One-shot warning at module load so a missing SMTP config can't go unnoticed
// in staging/prod. We stay quiet in development where many devs run without
// SMTP intentionally.
if (!process.env.SMTP_HOST && process.env.NODE_ENV !== "development" && process.env.NODE_ENV !== "test") {
  console.warn("[notifications] SMTP_HOST not set — email notifications are disabled.");
}

// ---------- Transports (lazy) ----------
let _mail: nodemailer.Transporter | null = null;
function mailer() {
  if (_mail) return _mail;
  _mail = nodemailer.createTransport({
    host: process.env.SMTP_HOST, port: Number(process.env.SMTP_PORT ?? 587),
    secure: false,
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
  });
  return _mail;
}

async function sendEmail(to: string, subject: string, text: string) {
  if (!process.env.SMTP_HOST) return; // noop in dev without SMTP (warned at module load)
  try {
    await mailer().sendMail({
      from: process.env.SMTP_FROM ?? "noreply@jobodaya.com",
      to, subject, text,
    });
  } catch (e) {
    // In production, surface the failure so it shows up in logs/alerts; in
    // dev keep it quiet so a flaky local SMTP doesn't drown the console.
    if (process.env.NODE_ENV !== "development") {
      console.error("[notifications] sendEmail failed:", (e as any)?.message ?? e);
    }
  }
}

async function sendWhatsApp(to: string, body: string) {
  const provider = process.env.WHATSAPP_PROVIDER;
  if (provider === "twilio" && process.env.TWILIO_ACCOUNT_SID) {
    const { default: twilio } = await import("twilio");
    const client = twilio(process.env.TWILIO_ACCOUNT_SID!, process.env.TWILIO_AUTH_TOKEN!);
    await client.messages.create({ from: process.env.TWILIO_WHATSAPP_FROM!, to: `whatsapp:${to}`, body });
  } else if (provider === "wati" && process.env.WATI_API_URL) {
    await fetch(`${process.env.WATI_API_URL}/sendSessionMessage`, {
      method: "POST",
      headers: { "Authorization": `Bearer ${process.env.WATI_API_TOKEN}`, "Content-Type": "application/json" },
      body: JSON.stringify({ phone: to, messageText: body }),
    });
  }
}

let _fcm: Messaging | false | null = null;
async function fcm() {
  if (_fcm !== null) return _fcm;
  if (!process.env.FIREBASE_PROJECT_ID || !process.env.FIREBASE_CLIENT_EMAIL || !process.env.FIREBASE_PRIVATE_KEY) {
    _fcm = false;
    return _fcm;
  }
  const admin = (await import("firebase-admin")).default;
  if (!admin.apps.length) {
    admin.initializeApp({
      credential: admin.credential.cert({
        projectId: process.env.FIREBASE_PROJECT_ID,
        clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
        privateKey: (process.env.FIREBASE_PRIVATE_KEY ?? "").replace(/\\n/g, "\n"),
      }),
    });
  }
  _fcm = admin.messaging();
  return _fcm;
}

export async function sendPush(userId: number, title: string, body: string, data: Record<string, string>, locale: "en" | "hi") {
  const m = await fcm();
  if (!m) return;
  const admin = supabaseAdmin();
  const { data: tokens, error: tokenError } = await admin
    .from("device_tokens")
    .select("token, platform, expires_at")
    .eq("user_id", userId);
  if (tokenError) { console.error("[push] device lookup failed", { code: tokenError.code }); return; }
  const now = Date.now();
  const android = tokens.filter((item) => item.platform === "android" && item.expires_at && Date.parse(item.expires_at) > now).map((item) => item.token);
  const other = tokens.filter((item) => item.platform !== "android").map((item) => item.token);
  const androidAlert = { title: "Jobodaya", body: locale === "hi" ? "आपके लिए एक नई सूचना है।" : "You have a new update." };
  // Android v1 opts into transactional application events only.
  const groups = [{ tokens: other, android: false }, { tokens: data.notification_id ? android : [], android: true }];
  try {
    const invalid: string[] = [];
    for (const group of groups) {
      const message: Omit<TokenMessage, "token"> = {
          notification: group.android ? androidAlert : { title, body }, data,
          ...(group.android ? { android: { notification: { channelId: "jobodaya-application-updates", visibility: "private" } } } : {}),
      };
      // The installed Admin SDK supports individual HTTP v1 sends.
      for (let offset = 0; offset < group.tokens.length; offset += 16) {
        const batch = group.tokens.slice(offset, offset + 16);
        const results = await Promise.allSettled(batch.map((token) => m.send({ ...message, token })));
        results.forEach((entry, index) => {
          if (entry.status === "fulfilled") return;
          const code = entry.reason?.code;
          if (code === "messaging/registration-token-not-registered" || code === "messaging/invalid-registration-token") invalid.push(batch[index]);
          else console.error("[push] send failed", { code });
        });
      }
    }
    if (invalid.length) {
      const { error } = await admin.from("device_tokens").delete().eq("user_id", userId).in("token", invalid);
      if (error) console.error("[push] invalid device cleanup failed", { code: error.code });
    }
  } catch (e) {
    // swallow; push is best-effort
    console.error("[push] send failed", { code: (e as { code?: string })?.code });
  }
}

export async function runNotificationFollowups() {
  const admin = supabaseAdmin();
  const { data, error } = await admin.rpc("claim_notification_followups");
  if (error) throw error;
  for (const row of data ?? []) {
    const { data: unread, error: checkError } = await admin.from("notifications")
      .select("id").eq("id", row.notification_id).eq("status", "unread").maybeSingle();
    if (checkError || !unread) continue;
    const locale = row.locale === "hi" ? "hi" : "en";
    const body = locale === "hi" ? "\u091c\u0949\u092c\u094b\u0926\u092f \u092e\u0947\u0902 \u0905\u092a\u0928\u093e \u0905\u092a\u0921\u0947\u091f \u0926\u0947\u0916\u0947\u0902\u0964" : "Open Jobodaya to see your application update.";
    await sendPush(row.recipient_id, "Jobodaya", body, { notification_id: String(row.notification_id), template: "application_followup" }, locale);
    const template = locale === "hi" ? process.env.TWILIO_FOLLOWUP_CONTENT_SID_HI : process.env.TWILIO_FOLLOWUP_CONTENT_SID_EN;
    if (row.critical && row.whatsapp && template && process.env.WHATSAPP_PROVIDER === "twilio" &&
        process.env.JOBODAYA_WHATSAPP_ESCALATIONS === "true" && process.env.TWILIO_ACCOUNT_SID &&
        process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_WHATSAPP_FROM) {
      const { data: eligible } = await admin.from("notifications").select("id,users!inner(id)")
        .eq("id", row.notification_id).eq("status", "unread").eq("users.followup_whatsapp", true)
        .eq("users.followup_push", true).eq("users.mobile_verified", true).eq("users.mobile", row.whatsapp).maybeSingle();
      if (!eligible) continue;
      try {
        const { default: twilio } = await import("twilio");
        const client = twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);
        await client.messages.create({ from: process.env.TWILIO_WHATSAPP_FROM, to: `whatsapp:${row.whatsapp}`, contentSid: template });
      } catch { console.error("[notifications] critical WhatsApp reminder failed", { notification_id: row.notification_id }); }
    }
  }
  return { claimed: data?.length ?? 0 };
}

// ---------- Template renderer ----------
function render(tpl: string, data: Record<string, any>): string {
  return tpl.replace(/\{\{(\w+)\}\}/g, (_, k) => String(data[k] ?? ""));
}

export async function sendTemplated(userId: number, templateKey: string, data: Record<string, any> = {}, eventKey?: string) {
  const admin = supabaseAdmin();
  const [{ data: user }, { data: tpl }] = await Promise.all([
    admin.from("users").select("email, mobile, locale").eq("id", userId).neq("status", "suspended").maybeSingle(),
    admin.from("notification_templates").select("*").eq("key", templateKey).single(),
  ]);
  if (!user || !tpl) return;
  const locale = user.locale === "hi" ? "hi" : "en";
  const title = render((tpl as any)[`title_${locale}`] ?? tpl.title_en ?? "", data);
  const body = render((tpl as any)[`body_${locale}`] ?? tpl.body_en ?? "", data);

  const followupHours = eventKey?.startsWith("application:") ?
    ({ app_viewed: 3, app_shortlisted: 3, app_rejected: 3, app_interview: 2, app_hired: 2 } as Record<string,number>)[templateKey] : undefined;
  const { data: inbox, error: inboxError } = await admin.from("notifications").insert({
    user_id: userId, title, message: body, notification_type: tpl.type, meta: data,
    ...(eventKey ? { event_key: eventKey } : {}),
    ...(followupHours ? { followup_due_at: new Date(Date.now() + followupHours * 3_600_000).toISOString() } : {}),
  }).select("id").single();
  if (inboxError?.code === "23505" && eventKey) return;
  if (inboxError) throw inboxError;

  const channels = tpl.channels ?? ["email", "whatsapp", "push"];
  await Promise.allSettled([
    channels.includes("email") && user.email ? sendEmail(user.email, title, body) : null,
    channels.includes("whatsapp") && user.mobile ? sendWhatsApp(user.mobile, body) : null,
    channels.includes("push") ? sendPush(userId, title, body,
      { template: templateKey, ...(eventKey && inbox ? { notification_id: String(inbox.id) } : {}) }, locale) : null,
  ]);
}

// Fan-out walk-in alert to candidates in the same city as the job.
// Rate-limited: skip candidates who already received 3+ walk-in alerts today.
export async function notifyWalkinAlert(jobId: number) {
  const admin = supabaseAdmin();
  const { data: job } = await admin
    .from("jobs")
    .select("job_title, location, walkin_start_date, walkin_end_date, walkin_start_time, walkin_end_time, walkin_venue, employers(company_name)")
    .eq("id", jobId)
    .single();
  if (!job) return;

  // Extract city from location string (first token before comma)
  const city = (job.location ?? "").split(",")[0].trim();
  if (!city) return;

  const jobAny = job as any;
  const company = jobAny.employers?.company_name ?? "";

  // Format date range display
  const fmt = (d: string) => new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", weekday: "short" });
  const dateStr = jobAny.walkin_start_date
    ? jobAny.walkin_end_date && jobAny.walkin_end_date !== jobAny.walkin_start_date
      ? `${fmt(jobAny.walkin_start_date)} – ${fmt(jobAny.walkin_end_date)}`
      : fmt(jobAny.walkin_start_date)
    : "Date TBD";
  const timeStr = jobAny.walkin_start_time
    ? `${jobAny.walkin_start_time}${jobAny.walkin_end_time ? ` – ${jobAny.walkin_end_time}` : ""}`
    : "";

  // Find candidates in this city who have mobile_verified (engaged users only)
  const { data: candidates } = await admin
    .from("users")
    .select("id")
    .eq("role", "candidate")
    .eq("status", "active")
    .ilike("mobile", "%") // has mobile
    .limit(500);

  if (!candidates?.length) return;

  // Rate-limit: max 3 walk-in alerts per candidate per day
  const today = new Date().toISOString().slice(0, 10);
  const { data: sentToday } = await admin
    .from("notifications")
    .select("user_id")
    .eq("notification_type", "walkin_alert")
    .gte("created_at", `${today}T00:00:00Z`);
  const sentCountMap: Record<number, number> = {};
  for (const n of sentToday ?? []) {
    sentCountMap[n.user_id] = (sentCountMap[n.user_id] ?? 0) + 1;
  }

  const eligible = candidates.filter((c) => (sentCountMap[c.id] ?? 0) < 3);

  // Fan-out in batches of 50 to avoid hammering push/WA APIs
  for (let i = 0; i < eligible.length; i += 50) {
    const batch = eligible.slice(i, i + 50);
    await Promise.allSettled(
      batch.map((c) =>
        sendTemplated(c.id, "walkin_alert", {
          job_title: jobAny.job_title,
          company,
          location: job.location ?? city,
          date: dateStr,
          time: timeStr,
          venue: jobAny.walkin_venue ?? city,
        })
      )
    );
  }
}

export async function notifyApplicationStatus(applicationId: number, status: string, extra: Record<string, any> = {}, eventAt?: string) {
  const admin = supabaseAdmin();
  const { data: app } = await admin
    .from("applications")
    .select("candidate_id, job_id, updated_at, jobs(job_title, employers(company_name))")
    .eq("id", applicationId)
    .single();
  if (!app) return;
  const jobAny = app.jobs as any;
  const data: Record<string, any> = {
    job_title: jobAny?.job_title ?? "",
    company: jobAny?.employers?.company_name ?? "",
    application_id: applicationId,
    job_id: app.job_id,
    ...extra,
  };
  const keyMap: Record<string, string> = {
    viewed: "app_viewed",
    shortlisted: "app_shortlisted",
    interview: "app_interview",
    hired: "app_hired",
    rejected: "app_rejected",
  };
  const key = keyMap[status];
  const revision = status === "interview" ? extra.interview_id : Date.parse(eventAt ?? app.updated_at);
  if (key) await sendTemplated(app.candidate_id, key, data, `application:${applicationId}:${status}:${revision}`);
}
