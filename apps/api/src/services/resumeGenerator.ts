import puppeteer from "puppeteer";
import { randomUUID } from "node:crypto";
import { supabaseAdmin } from "../lib/supabase";
import { resolveResumeUrl, resumesBucket } from "../lib/storage";
import { HttpError } from "../middleware/error";

function esc(s: any): string {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[c] as string));
}

function skillChips(skills: string[], bg = "#eee", fg = "#222"): string {
  return (skills ?? [])
    .map((s) => `<span class="chip" style="background:${bg};color:${fg}">${esc(s)}</span>`)
    .join("");
}

const SIMPLE = (p: any) => `
<!doctype html><html><head><meta charset="utf-8"/><style>
body{font-family:Arial,Helvetica,sans-serif;color:#222;margin:40px;font-size:13px;line-height:1.5}
h1{margin:0 0 4px;font-size:26px}
h2{margin:18px 0 6px;font-size:14px;border-bottom:1px solid #999;padding-bottom:3px;letter-spacing:1px;text-transform:uppercase}
.meta{color:#555;margin-bottom:10px}
.chip{display:inline-block;padding:3px 8px;border-radius:10px;margin:2px;font-size:12px}
</style></head><body>
<h1>${esc(p.name)}</h1>
<div class="meta">${esc(p.email)} • ${esc(p.mobile)} • ${esc(p.location ?? "")}</div>
${p.summary ? `<h2>Summary</h2><p>${esc(p.summary)}</p>` : ""}
<h2>Skills</h2><div>${skillChips(p.skills ?? [])}</div>
<h2>Experience</h2><p>${esc(p.experience_years ?? 0)} years</p>
<h2>Education</h2><p>${esc(p.education ?? "")}</p>
</body></html>`;

// Modern: two-column, accent color on the left, chip-style skills, clean sans-serif.
const MODERN = (p: any) => `
<!doctype html><html><head><meta charset="utf-8"/><style>
*{box-sizing:border-box}
body{font-family:'Helvetica Neue',Arial,sans-serif;color:#1f2937;margin:0;font-size:12.5px;line-height:1.55}
.wrap{display:grid;grid-template-columns:35% 65%;min-height:1122px}
.left{background:#0b5fff;color:#fff;padding:32px 22px}
.left h1{font-size:24px;margin:0 0 4px;font-weight:700;letter-spacing:.2px}
.left .title{color:#d6e3ff;font-size:12px;margin-bottom:18px}
.left h3{font-size:11px;text-transform:uppercase;letter-spacing:1.4px;color:#bfd3ff;margin:18px 0 6px;border-bottom:1px solid rgba(255,255,255,.25);padding-bottom:4px}
.left .contact div{margin:3px 0}
.right{padding:32px 28px}
.right h2{font-size:14px;text-transform:uppercase;letter-spacing:1.5px;color:#0b5fff;margin:14px 0 8px;border-bottom:2px solid #0b5fff;padding-bottom:4px}
.chip{display:inline-block;padding:4px 9px;border-radius:999px;margin:3px 3px 3px 0;font-size:11.5px}
.summary{color:#374151}
.section p{margin:4px 0 10px}
</style></head><body>
<div class="wrap">
  <aside class="left">
    <h1>${esc(p.name)}</h1>
    <div class="title">${esc(p.headline ?? "Professional")}</div>
    <h3>Contact</h3>
    <div class="contact">
      <div>${esc(p.email)}</div>
      <div>${esc(p.mobile)}</div>
      <div>${esc(p.location ?? "")}</div>
    </div>
    <h3>Skills</h3>
    <div>${skillChips(p.skills ?? [], "rgba(255,255,255,.15)", "#fff")}</div>
    <h3>Languages</h3>
    <div>${skillChips(p.languages ?? ["English", "Hindi"], "rgba(255,255,255,.15)", "#fff")}</div>
  </aside>
  <main class="right">
    ${p.summary ? `<section class="section"><h2>Summary</h2><p class="summary">${esc(p.summary)}</p></section>` : ""}
    <section class="section">
      <h2>Experience</h2>
      <p><strong>${esc(p.experience_years ?? 0)} years</strong> of professional experience across ${esc((p.skills ?? []).slice(0, 3).join(", "))}.</p>
    </section>
    <section class="section">
      <h2>Education</h2>
      <p>${esc(p.education ?? "")}</p>
    </section>
    <section class="section">
      <h2>Preferences</h2>
      <p>Preferred location: ${esc(p.preferred_location ?? "Flexible")}<br/>
      Expected salary: ${p.expected_salary ? `₹${esc(p.expected_salary)}` : "Negotiable"}</p>
    </section>
  </main>
</div>
</body></html>`;

// Corporate: formal serif, monochrome, rule lines, no color accents, sidebar on right.
const CORPORATE = (p: any) => `
<!doctype html><html><head><meta charset="utf-8"/><style>
*{box-sizing:border-box}
body{font-family:'Georgia','Times New Roman',serif;color:#111;margin:0;font-size:12.5px;line-height:1.6}
.page{padding:48px 56px}
.head{text-align:center;border-bottom:2px solid #111;padding-bottom:14px;margin-bottom:18px}
.head h1{margin:0;font-size:28px;letter-spacing:3px;font-weight:normal}
.head .meta{margin-top:6px;font-size:11.5px;letter-spacing:1px;color:#333}
.grid{display:grid;grid-template-columns:68% 32%;gap:28px}
h2{font-size:12.5px;text-transform:uppercase;letter-spacing:2px;border-bottom:1px solid #111;padding-bottom:3px;margin:18px 0 8px;font-weight:bold}
.chip{display:inline-block;padding:2px 0;margin:0 10px 3px 0;font-size:12px}
.side ul{padding-left:16px;margin:4px 0}
.side li{margin-bottom:3px}
</style></head><body>
<div class="page">
  <header class="head">
    <h1>${esc((p.name ?? "").toUpperCase())}</h1>
    <div class="meta">${esc(p.email)}  |  ${esc(p.mobile)}  |  ${esc(p.location ?? "")}</div>
  </header>
  <div class="grid">
    <main>
      ${p.summary ? `<h2>Professional Summary</h2><p>${esc(p.summary)}</p>` : ""}
      <h2>Professional Experience</h2>
      <p><em>${esc(p.experience_years ?? 0)} years</em> — bringing expertise in ${esc((p.skills ?? []).slice(0, 4).join(", "))}.</p>
      <h2>Education</h2>
      <p>${esc(p.education ?? "")}</p>
    </main>
    <aside class="side">
      <h2>Core Skills</h2>
      <ul>${(p.skills ?? []).map((s: string) => `<li>${esc(s)}</li>`).join("")}</ul>
      <h2>Preferences</h2>
      <ul>
        <li>Location: ${esc(p.preferred_location ?? "Open")}</li>
        <li>Salary: ${p.expected_salary ? `₹${esc(p.expected_salary)}` : "Negotiable"}</li>
      </ul>
    </aside>
  </div>
</div>
</body></html>`;

// ATS: machine-parseable. Single column, standard section headings, no tables /
// columns / color / chips — exactly what applicant-tracking parsers expect.
const ATS = (p: any) => `
<!doctype html><html><head><meta charset="utf-8"/><style>
body{font-family:Arial,Helvetica,sans-serif;color:#000;margin:48px;font-size:12px;line-height:1.5}
h1{margin:0 0 2px;font-size:20px}
.meta{margin-bottom:14px}
h2{font-size:13px;margin:16px 0 4px;text-transform:uppercase;font-weight:bold}
ul{margin:4px 0;padding-left:18px}
</style></head><body>
<h1>${esc(p.name)}</h1>
<div class="meta">${esc(p.email)} | ${esc(p.mobile)} | ${esc(p.location ?? "")}</div>
<h2>Summary</h2>
<p>${esc(p.summary ?? "")}</p>
<h2>Skills</h2>
<p>${esc((p.skills ?? []).join(", "))}</p>
<h2>Experience</h2>
<p>${esc(p.experience_years ?? 0)} years of professional experience.</p>
<h2>Education</h2>
<p>${esc(p.education ?? "")}</p>
<h2>Preferences</h2>
<ul>
  <li>Preferred location: ${esc(p.preferred_location ?? "Flexible")}</li>
  <li>Expected salary: ${p.expected_salary ? `INR ${esc(p.expected_salary)}` : "Negotiable"}</li>
</ul>
</body></html>`;

const TEMPLATES = { simple: SIMPLE, modern: MODERN, corporate: CORPORATE, ats: ATS };
export type ResumeTemplate = keyof typeof TEMPLATES;

export async function generateResumePdf(userId: number, template: ResumeTemplate = "simple", preview = false) {
  const admin = supabaseAdmin();
  const [account, candidate] = await Promise.all([
    admin.from("users").select("name,email,mobile").eq("id", userId).single(),
    admin.from("candidate_profiles").select("current_location,preferred_location,professional_summary,experience_years,skills,education,highest_qualification,expected_salary,referral_resume_unlocked").eq("user_id", userId).maybeSingle(),
  ]);
  if (account.error || candidate.error) throw account.error ?? candidate.error;
  const { data: user } = account;
  const { data: profile } = candidate;
  if (!profile) throw new HttpError(409, "profile_required");
  if (!preview && !profile.referral_resume_unlocked) throw new HttpError(403, "resume_referral_reward_required");
  const render = TEMPLATES[template] ?? SIMPLE;
  const html = render({
    ...user,
    ...profile,
    location: profile?.current_location ?? profile?.preferred_location,
    summary: profile.professional_summary,
    education: profile.highest_qualification || profile.education,
  });

  const browser = await puppeteer.launch({ args: ["--no-sandbox", "--disable-setuid-sandbox"] });
  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 794, height: 1123 });
    await page.setContent(html, { waitUntil: "domcontentloaded" });
    if (preview) {
      const height = Math.min(10000, await page.evaluate(() => Math.max(1123, document.documentElement.scrollHeight)));
      const data = await page.screenshot({ type: "jpeg", quality: 84, encoding: "base64", captureBeyondViewport: true, clip: { x: 0, y: 0, width: 794, height } });
      return { image: "data:image/jpeg;base64," + data, width: 794, height };
    }
    const pdf = await page.pdf({ format: "A4", margin: { top: "20mm", bottom: "20mm", left: "15mm", right: "15mm" } });
    const path = `${userId}/generated_${template}_${randomUUID()}.pdf`;
    const bucket = admin.storage.from(resumesBucket());
    const { error: uploadError } = await bucket.upload(path, pdf, { contentType: "application/pdf" });
    if (uploadError) throw uploadError;
    const url = await resolveResumeUrl(path);
    const save = url && await admin.from("resumes").insert({ user_id: userId, resume_file: path, source: "generated" });
    if (!save || save.error) {
      await bucket.remove([path]);
      throw (save && save.error) || new HttpError(502, "resume_link_unavailable");
    }
    return { url };
  } finally {
    await browser.close();
  }
}
