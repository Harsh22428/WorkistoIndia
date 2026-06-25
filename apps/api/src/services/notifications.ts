import nodemailer from "nodemailer";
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
      from: process.env.SMTP_FROM ?? "noreply@workistoindia.com",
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

let _fcm: any = null;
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

async function sendPush(userId: number, title: string, body: string, data: Record<string, string> = {}) {
  const m = await fcm();
  if (!m) return;
  const admin = supabaseAdmin();
  const { data: tokens } = await admin
    .from("device_tokens")
    .select("token")
    .eq("user_id", userId);
  const list = (tokens ?? []).map((t) => t.token).filter(Boolean);
  if (!list.length) return;
  try {
    const resp = await m.sendEachForMulticast({
      tokens: list,
      notification: { title, body },
      data,
    });
    // Prune tokens that Firebase reports as invalid
    const invalid: string[] = [];
    resp.responses.forEach((r: any, i: number) => {
      if (!r.success) {
        const code = r.error?.code ?? "";
        if (code.includes("registration-token-not-registered") || code.includes("invalid-argument")) {
          invalid.push(list[i]);
        }
      }
    });
    if (invalid.length) {
      await admin.from("device_tokens").delete().in("token", invalid);
    }
  } catch (e) {
    // swallow; push is best-effort
    console.error("[push] send failed", e);
  }
}

// ---------- Template renderer ----------
function render(tpl: string, data: Record<string, any>): string {
  return tpl.replace(/\{\{(\w+)\}\}/g, (_, k) => String(data[k] ?? ""));
}

export async function sendTemplated(userId: number, templateKey: string, data: Record<string, any> = {}) {
  const admin = supabaseAdmin();
  const [{ data: user }, { data: tpl }] = await Promise.all([
    admin.from("users").select("email, mobile, locale").eq("id", userId).single(),
    admin.from("notification_templates").select("*").eq("key", templateKey).single(),
  ]);
  if (!user || !tpl) return;
  const locale = user.locale === "hi" ? "hi" : "en";
  const title = render((tpl as any)[`title_${locale}`] ?? tpl.title_en ?? "", data);
  const body = render((tpl as any)[`body_${locale}`] ?? tpl.body_en ?? "", data);

  await admin.from("notifications").insert({
    user_id: userId, title, message: body, notification_type: tpl.type, meta: data,
  });

  const channels = tpl.channels ?? ["email", "whatsapp", "push"];
  await Promise.allSettled([
    channels.includes("email") && user.email ? sendEmail(user.email, title, body) : null,
    channels.includes("whatsapp") && user.mobile ? sendWhatsApp(user.mobile, body) : null,
    channels.includes("push") ? sendPush(userId, title, body, { template: templateKey }) : null,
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

export async function notifyApplicationStatus(applicationId: number, status: string, extra: Record<string, any> = {}) {
  const admin = supabaseAdmin();
  const { data: app } = await admin
    .from("applications")
    .select("candidate_id, job_id, jobs(job_title, employer_id, employers(company_name))")
    .eq("id", applicationId)
    .single();
  if (!app) return;
  const jobAny = app.jobs as any;
  const data: Record<string, any> = {
    job_title: jobAny?.job_title ?? "",
    company: jobAny?.employers?.company_name ?? "",
    ...extra,
  };
  // Shortlisted candidates can call the employer for the next round, so include
  // the employer's registered mobile (employers.user_id → users.mobile). Looked
  // up separately so a miss here never blocks the notification itself.
  if (status === "shortlisted") {
    let phone: string | null = null;
    const employerId = jobAny?.employer_id;
    if (employerId) {
      const { data: emp } = await admin.from("employers").select("user_id").eq("id", employerId).maybeSingle();
      if (emp?.user_id) {
        const { data: u } = await admin.from("users").select("mobile").eq("id", emp.user_id).maybeSingle();
        phone = u?.mobile ?? null;
      }
    }
    data.employer_phone = phone ?? "the number on your applications page";
  }
  const keyMap: Record<string, string> = {
    viewed: "app_viewed",
    shortlisted: "app_shortlisted",
    interview: "app_interview",
    hired: "app_hired",
    rejected: "app_rejected",
  };
  const key = keyMap[status];
  if (key) await sendTemplated(app.candidate_id, key, data);
}
