"use client";
import Link from "next/link";
import { motion } from "framer-motion";
import { Icon } from "./Icon";
import { Badge } from "./Badge";
import { BrandName } from "./BrandName";

export type JobCardData = {
  id: number;
  job_title: string;
  company_name?: string;
  location?: string;
  job_type?: string;
  contract_terms?: { months: number } | null;
  salary_min?: number;
  salary_max?: number;
  salary_period?: string;
  work_mode?: string;
  vacancies?: number;
  experience_required?: number;
  skills_required?: string | string[];
  is_featured?: boolean;
  is_boosted?: boolean;
  match_score?: number;
  posted_at?: string;
  distance_km?: number;
  // Walk-in fields
  walkin_start_date?: string;
  walkin_end_date?: string;
  walkin_start_time?: string;
  walkin_end_time?: string;
  walkin_venue?: string;
};

function fmtSalary(min?: number, max?: number, period?: string) {
  if (!min && !max) return "Salary not disclosed";
  const f = (n: number) => n >= 100000 ? `${(n / 100000).toFixed(1)}L` : `${Math.round(n / 1000)}k`;
  const suffix = period === "yearly" ? "/yr" : period === "daily" ? "/day" : "/mo";
  const range = min && max ? `₹${f(min)} – ${f(max)}` : `₹${f((min ?? max)!)}`;
  return `${range}${suffix}`;
}

const WORK_MODE_LABEL: Record<string, string> = { wfh: "Work from home", hybrid: "Hybrid", onsite: "On-site" };

function asSkills(s?: string | string[]) {
  if (!s) return [];
  if (Array.isArray(s)) return s.slice(0, 4);
  return s.split(/[,;]/).map((x) => x.trim()).filter(Boolean).slice(0, 4);
}

function fmtWalkinDate(start?: string, end?: string) {
  if (!start) return null;
  const fmt = (d: string) => new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
  if (end && end !== start) return `${fmt(start)} – ${fmt(end)}`;
  return fmt(start);
}

export function JobCard({ job, compact }: { job: JobCardData; compact?: boolean }) {
  const skills = asSkills(job.skills_required);
  const isWalkin = job.job_type === "walk_in";
  const walkinDate = fmtWalkinDate(job.walkin_start_date, job.walkin_end_date);
  const walkinTime = job.walkin_start_time
    ? `${job.walkin_start_time}${job.walkin_end_time ? ` – ${job.walkin_end_time}` : ""}`
    : null;

  return (
    <motion.div
      whileHover={{ y: -4, boxShadow: "0 12px 32px -8px rgba(15,23,42,0.14)" }}
      whileTap={{ scale: 0.99 }}
      transition={{ type: "spring", stiffness: 380, damping: 24 }}
    >
      <Link
        href={`/jobs/${job.id}`}
        className="card group flex flex-col gap-3 focus-visible:shadow-ring focus-visible:outline-none"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className={`grid h-12 w-12 shrink-0 place-items-center rounded-xl md:h-14 md:w-14 ${isWalkin ? "bg-violet-50 text-violet-700" : "bg-brand-50 text-brand-700"}`}>
              {isWalkin ? <Icon.MapPin size={22} /> : <Icon.Briefcase size={22} />}
            </div>
            <div className="min-w-0">
              <h3 className="truncate font-display text-base font-semibold text-ink-900 group-hover:text-brand-700 transition-colors md:text-lg">{job.job_title}</h3>
              <div className="mt-0.5 truncate text-sm text-ink-500">{job.company_name ?? <BrandName className="text-brand-700" />}</div>
            </div>
          </div>
          <div className="flex flex-col items-end gap-1">
            {isWalkin && (
              <span className="inline-flex items-center gap-1 rounded-full bg-violet-100 px-2 py-0.5 text-xs font-bold uppercase tracking-wide text-violet-700">
                🚶 Walk-in
              </span>
            )}
            {!isWalkin && job.is_featured && <Badge tone="accent" icon={<Icon.Sparkles size={12} />}>Featured</Badge>}
            {typeof job.match_score === "number" && (
              <Badge tone="success">{job.match_score}% match</Badge>
            )}
          </div>
        </div>

        {/* Walk-in date/venue strip */}
        {isWalkin && (walkinDate || job.walkin_venue) && (
          <div className="rounded-xl bg-violet-50 px-3 py-2 text-xs text-violet-800">
            {walkinDate && (
              <div className="flex items-center gap-1.5 font-semibold">
                <Icon.Calendar size={12} />
                {walkinDate}{walkinTime && `, ${walkinTime}`}
              </div>
            )}
            {job.walkin_venue && (
              <div className="mt-0.5 flex items-center gap-1.5 truncate text-violet-600">
                <Icon.MapPin size={12} />
                {job.walkin_venue}
              </div>
            )}
          </div>
        )}

        <div className="flex flex-wrap gap-x-4 gap-y-2 text-xs text-ink-500 md:text-sm">
          {job.location && <span className="inline-flex items-center gap-1.5"><Icon.MapPin size={14} /> {job.location}</span>}
          {typeof job.distance_km === "number" && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">
              <Icon.MapPin size={11} /> ~{job.distance_km < 1 ? "<1" : job.distance_km.toFixed(1)} km
            </span>
          )}
          {!isWalkin && job.job_type && <span className="inline-flex items-center gap-1.5"><Icon.Briefcase size={14} /> {job.job_type.replace(/_/g, " ")}{job.contract_terms && ` · ${job.contract_terms.months} mo`}</span>}
          {job.work_mode && job.work_mode !== "onsite" && <span className="inline-flex items-center gap-1.5"><Icon.MapPin size={14} /> {WORK_MODE_LABEL[job.work_mode] ?? job.work_mode}</span>}
          {(job.salary_min || job.salary_max) && <span className="inline-flex items-center gap-1.5"><Icon.Coins size={14} /> {fmtSalary(job.salary_min, job.salary_max, job.salary_period)}</span>}
          {typeof job.experience_required === "number" && <span className="inline-flex items-center gap-1.5"><Icon.TrendingUp size={14} /> {job.experience_required}+ yrs</span>}
          {typeof job.vacancies === "number" && job.vacancies > 1 && <span className="inline-flex items-center gap-1.5"><Icon.Users size={14} /> {job.vacancies} openings</span>}
        </div>

        {!compact && skills.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {skills.map((s) => <span key={s} className="chip">{s}</span>)}
          </div>
        )}

        <div className="mt-1 flex items-center justify-between border-t border-ink-100 pt-3 text-xs text-ink-500">
          <span>{job.posted_at ? new Date(job.posted_at).toLocaleDateString() : "Recently posted"}</span>
          <motion.span
            className={`inline-flex items-center gap-1 font-semibold ${isWalkin ? "text-violet-700" : "text-brand-700"}`}
            whileHover={{ gap: "8px" }}
            transition={{ type: "spring", stiffness: 400, damping: 20 }}
          >
            {isWalkin ? "View drive" : "View details"} <Icon.ArrowRight size={14} />
          </motion.span>
        </div>
      </Link>
    </motion.div>
  );
}
