import cron from "node-cron";
import { supabaseAdmin } from "../lib/supabase";
import { runNotificationFollowups, sendPush, sendTemplated } from "../services/notifications";
import { dayDigest, DIGEST_COLUMNS } from "../lib/activityDigest";
import { listFlaggedPartners } from "../services/anomaly";
import { cleanupExpiredOtps } from "../services/otp";
import { cleanupExpiredEmailOtps } from "../services/emailOtp";
import { computeMatch } from "@workisto/shared";
import { whatsappDailyAlertCron } from "../services/whatsappBot";

// Activity-log retention window (decision Q3): months kept hot before the
// oldest partition is exported + dropped.
const ACTIVITY_RETAIN_MONTHS = 6;

export function startCron() {
  cron.schedule("* * * * *", () => runCronByKey("interview_reminders").catch(console.error));
  cron.schedule("15 * * * *", () => runCronByKey("application_waiting_reminders").catch(console.error));
  cron.schedule("* * * * *", () => runCronByKey("notification_followups").catch(console.error));
  // 8.1 hourly job alert
  cron.schedule("0 * * * *", () => runCronByKey("job_alert").catch(console.error));
  // 8.2 daily boost expiry at midnight
  cron.schedule("0 0 * * *", () => runCronByKey("boost_expiry").catch(console.error));
  // 8.4 employer inactivity (daily 09:00)
  cron.schedule("0 9 * * *", () => runCronByKey("employer_inactivity").catch(console.error));
  // 8.6 daily analytics (01:00)
  cron.schedule("0 1 * * *", () => runCronByKey("analytics_daily").catch(console.error));
  // Monthly partner bonus (1st of month 02:00)
  cron.schedule("0 2 1 * *", () => runCronByKey("partner_bonus").catch(console.error));
  // Superadmin: daily activity digest (00:30) + partition maintenance/retention (03:00)
  cron.schedule("30 0 * * *", () => runCronByKey("activity_digest").catch(console.error));
  cron.schedule("0 3 * * *", () => runCronByKey("activity_partitions").catch(console.error));
  // Superadmin: anomaly alert sweep (every 30 min)
  cron.schedule("*/30 * * * *", () => runCronByKey("anomaly_alerts").catch(console.error));
  // OTP table janitor (daily 03:30) — drops rows older than 24h.
  cron.schedule("30 3 * * *", () => runCronByKey("otp_cleanup").catch(console.error));
  // WhatsApp daily job alert digest (04:00 UTC = 09:30 IST)
  cron.schedule("0 4 * * *", () => runCronByKey("whatsapp_daily_alert").catch(console.error));
  // Pricing v3: hide jobs of employers whose plan has expired (every 15 min).
  cron.schedule("*/15 * * * *", () => runCronByKey("plan_expiry").catch(console.error));
  console.log("cron schedulers registered");
}

export async function runCronByKey(key: string) {
  switch (key) {
    case "application_waiting_reminders": {
      const { data, error } = await supabaseAdmin().rpc("create_application_waiting_reminders");
      if (error) throw error;
      return { reminders: data };
    }
    case "notification_followups": return runNotificationFollowups();
    case "interview_reminders": {
      const { data, error } = await supabaseAdmin().rpc("create_due_interview_reminders");
      if (error) throw error;
      for (const reminder of data ?? []) {
        await sendPush(reminder.recipient_id, reminder.title, reminder.body,
          { template: "interview_reminder", notification_id: String(reminder.notification_id) }, reminder.locale);
      }
      return { reminders: data?.length ?? 0 };
    }
    case "job_alert": return jobAlertCron();
    case "boost_expiry": return boostExpiryCron();
    case "employer_inactivity": return employerInactivityCron();
    case "analytics_daily": return dailyAnalyticsAggregator();
    case "partner_bonus": return partnerMonthlyBonus();
    case "activity_digest": return activityDigestCron();
    case "activity_partitions": return activityPartitionCron();
    case "anomaly_alerts": return anomalyAlertCron();
    case "otp_cleanup": {
      const [mobile, email] = await Promise.all([cleanupExpiredOtps(), cleanupExpiredEmailOtps()]);
      return { mobile, email };
    }
    case "whatsapp_daily_alert": return whatsappDailyAlertCron();
    case "plan_expiry": return planExpiryCron();
    default: return { skipped: true };
  }
}

// T8 — compute yesterday's integrity digest over activity_log → activity_digest.
async function activityDigestCron() {
  const admin = supabaseAdmin();
  const day = new Date(); day.setUTCHours(0, 0, 0, 0); day.setUTCDate(day.getUTCDate() - 1);
  const dayStr = day.toISOString().slice(0, 10);
  const { data: rows, error } = await admin
    .from("activity_log").select(DIGEST_COLUMNS)
    .gte("created_at", `${dayStr}T00:00:00Z`).lte("created_at", `${dayStr}T23:59:59.999Z`)
    .order("id", { ascending: true });
  if (error) throw error;
  await admin.from("activity_digest").upsert({
    day: dayStr, row_count: (rows ?? []).length, digest: dayDigest(rows ?? []), computed_at: new Date().toISOString(),
  });
  return { day: dayStr, rows: (rows ?? []).length };
}

// T8/T10 — ensure next month's partition exists; drop partitions past retention
// (export-to-cold is a separate operational step before the drop runs in prod).
async function activityPartitionCron() {
  const admin = supabaseAdmin();
  const next = new Date(); next.setUTCMonth(next.getUTCMonth() + 1);
  await admin.rpc("ensure_activity_partition", { d: next.toISOString().slice(0, 10) });
  const drop = new Date(); drop.setUTCMonth(drop.getUTCMonth() - ACTIVITY_RETAIN_MONTHS);
  drop.setUTCDate(1);
  await admin.rpc("drop_activity_partition", { month_start: drop.toISOString().slice(0, 10) });
  return { ensured: next.toISOString().slice(0, 7), dropped: drop.toISOString().slice(0, 7) };
}

// T7 — alert all super_admins about partners with active high-severity flags.
async function anomalyAlertCron() {
  const admin = supabaseAdmin();
  const flagged = await listFlaggedPartners();
  const high = flagged.filter((f) => f.flags.some((x) => x.severity === "high"));
  if (!high.length) return { alerted: 0 };
  const { data: supers } = await admin.from("users").select("id").eq("role", "admin").eq("admin_role", "super_admin");
  for (const s of supers ?? []) {
    await sendTemplated((s as any).id, "superadmin_anomaly_alert", {
      n: high.length,
      detail: high.map((f) => `partner #${f.partner_id}: ${f.flags.map((x) => x.type).join(",")}`).join("; "),
    });
  }
  return { alerted: supers?.length ?? 0, partners: high.length };
}

async function jobAlertCron() {
  const admin = supabaseAdmin();
  const since = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const { data: newJobs } = await admin.from("jobs").select("*").eq("status", "active").eq("hidden_by_plan", false).gte("created_at", since);
  if (!newJobs?.length) return { matched: 0 };

  const { data: candidates } = await admin.from("candidate_profiles")
    .select("user_id, skills, experience_years, current_location, preferred_location, preferred_locations, expected_salary, profile_score, users!inner(email, mobile)")
    .limit(5000);

  let sent = 0;
  for (const job of newJobs) {
    for (const c of candidates ?? []) {
      const m = computeMatch(c as any, job as any);
      if (m.total >= 60) {
        await sendTemplated((c as any).user_id, "job_match", { job_title: job.job_title, company: "" });
        sent++;
      }
    }
  }
  return { jobs: newJobs.length, sent };
}

async function boostExpiryCron() {
  const admin = supabaseAdmin();
  const { data } = await admin.from("candidate_profiles")
    .update({ boost_status: false })
    .lt("boost_expiry", new Date().toISOString())
    .eq("boost_status", true)
    .select("user_id");
  return { expired: data?.length ?? 0 };
}

// Pricing v3 — when an employer's plan validity lapses, hide their live jobs
// from public listings until the plan is renewed (renewal un-hides them in
// grantEmployerPlan). Only paid plans set current_plan_expiry; Free is NULL.
async function planExpiryCron() {
  const admin = supabaseAdmin();
  const now = new Date().toISOString();
  const { data: expired } = await admin
    .from("employers")
    .select("id")
    .not("current_plan_expiry", "is", null)
    .lt("current_plan_expiry", now);
  const ids = (expired ?? []).map((e: any) => e.id);
  if (!ids.length) return { employers: 0, hidden: 0 };
  const { data } = await admin
    .from("jobs")
    .update({ hidden_by_plan: true })
    .in("employer_id", ids)
    .eq("status", "active")
    .eq("hidden_by_plan", false)
    .select("id");
  return { employers: ids.length, hidden: data?.length ?? 0 };
}

async function employerInactivityCron() {
  const admin = supabaseAdmin();
  const weekAgo = new Date(Date.now() - 7 * 86400 * 1000).toISOString();
  const { data: emps } = await admin.from("employers").select("user_id, users(last_login_at)");
  for (const e of emps ?? []) {
    const ll = (e as any).users?.last_login_at;
    if (ll && ll < weekAgo) {
      await sendTemplated((e as any).user_id, "employer_inactive", { n: 3 });
    }
  }
  return { checked: emps?.length ?? 0 };
}

async function dailyAnalyticsAggregator() {
  const admin = supabaseAdmin();
  const day = new Date(); day.setHours(0, 0, 0, 0); day.setDate(day.getDate() - 1);
  const dayStr = day.toISOString().slice(0, 10);
  const from = day.toISOString();
  const to = new Date(day.getTime() + 86400 * 1000).toISOString();

  const [nc, ne, jp, ap, hi, rev] = await Promise.all([
    admin.from("users").select("*", { count: "exact", head: true }).eq("role", "candidate").gte("created_at", from).lt("created_at", to),
    admin.from("users").select("*", { count: "exact", head: true }).eq("role", "employer").gte("created_at", from).lt("created_at", to),
    admin.from("jobs").select("*", { count: "exact", head: true }).gte("created_at", from).lt("created_at", to),
    admin.from("applications").select("*", { count: "exact", head: true }).gte("applied_date", from).lt("applied_date", to),
    admin.from("applications").select("*", { count: "exact", head: true }).eq("application_status", "hired").gte("updated_at", from).lt("updated_at", to),
    admin.from("payments").select("amount").eq("payment_status", "success").gte("created_at", from).lt("created_at", to),
  ]);
  const revenue = (rev.data ?? []).reduce((s: number, p: any) => s + Number(p.amount), 0);

  await admin.from("analytics_daily").upsert({
    day: dayStr,
    new_candidates: nc.count ?? 0, new_employers: ne.count ?? 0,
    jobs_posted: jp.count ?? 0, applications: ap.count ?? 0,
    hires: hi.count ?? 0, revenue,
  });
  return { day: dayStr };
}

async function partnerMonthlyBonus() {
  // Section 10.2 monthly milestones
  const admin = supabaseAdmin();
  const monthAgo = new Date(); monthAgo.setMonth(monthAgo.getMonth() - 1);
  const { data: partners } = await admin.from("users").select("id").in("role", ["registration_partner", "bd_partner"]);
  for (const p of partners ?? []) {
    const { count: regs } = await admin.from("users").select("*", { count: "exact", head: true }).eq("referred_by", p.id).eq("role", "candidate").gte("created_at", monthAgo.toISOString());
    const bonuses: Array<[number, number, string]> = [
      [50, 1000, "50 candidate registrations milestone"],
      [5, 2000, "5 employer packages milestone"],
      [10, 5000, "10 successful placements milestone"],
    ];
    if ((regs ?? 0) >= bonuses[0][0]) {
      await admin.from("partner_commissions").insert({
        partner_id: p.id, event_type: "referral", amount: bonuses[0][1], status: "pending", meta: { bonus: bonuses[0][2] },
      });
    }
  }
  return { processed: partners?.length ?? 0 };
}
