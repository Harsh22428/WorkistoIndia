"use client";
import Link from "next/link";
import { motion } from "framer-motion";
import { Icon } from "./Icon";
import { Badge } from "./Badge";

export type JobCardData = {
  id: number;
  job_title: string;
  company_name?: string;
  location?: string;
  job_type?: string;
  salary_min?: number;
  salary_max?: number;
  experience_required?: number;
  skills_required?: string | string[];
  is_featured?: boolean;
  is_boosted?: boolean;
  match_score?: number;
  posted_at?: string;
};

function fmtSalary(min?: number, max?: number) {
  if (!min && !max) return "Salary not disclosed";
  const f = (n: number) => n >= 100000 ? `${(n / 100000).toFixed(1)}L` : `${Math.round(n / 1000)}k`;
  if (min && max) return `₹${f(min)} – ${f(max)}`;
  return `₹${f((min ?? max)!)}`;
}

function asSkills(s?: string | string[]) {
  if (!s) return [];
  if (Array.isArray(s)) return s.slice(0, 4);
  return s.split(/[,;]/).map((x) => x.trim()).filter(Boolean).slice(0, 4);
}

export function JobCard({ job, compact }: { job: JobCardData; compact?: boolean }) {
  const skills = asSkills(job.skills_required);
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
            <div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700 md:h-14 md:w-14">
              <Icon.Briefcase size={22} />
            </div>
            <div className="min-w-0">
              <h3 className="truncate font-display text-base font-semibold text-ink-900 group-hover:text-brand-700 transition-colors md:text-lg">{job.job_title}</h3>
              <div className="mt-0.5 truncate text-sm text-ink-500">{job.company_name ?? "Workistoindia partner"}</div>
            </div>
          </div>
          <div className="flex flex-col items-end gap-1">
            {job.is_featured && <Badge tone="accent" icon={<Icon.Sparkles size={12} />}>Featured</Badge>}
            {typeof job.match_score === "number" && (
              <Badge tone="success">{job.match_score}% match</Badge>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-x-4 gap-y-2 text-xs text-ink-500 md:text-sm">
          {job.location && <span className="inline-flex items-center gap-1.5"><Icon.MapPin size={14} /> {job.location}</span>}
          {job.job_type && <span className="inline-flex items-center gap-1.5"><Icon.Briefcase size={14} /> {job.job_type.replace("_", " ")}</span>}
          {(job.salary_min || job.salary_max) && <span className="inline-flex items-center gap-1.5"><Icon.Coins size={14} /> {fmtSalary(job.salary_min, job.salary_max)}</span>}
          {typeof job.experience_required === "number" && <span className="inline-flex items-center gap-1.5"><Icon.TrendingUp size={14} /> {job.experience_required}+ yrs</span>}
        </div>

        {!compact && skills.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {skills.map((s) => <span key={s} className="chip">{s}</span>)}
          </div>
        )}

        <div className="mt-1 flex items-center justify-between border-t border-ink-100 pt-3 text-xs text-ink-500">
          <span>{job.posted_at ? new Date(job.posted_at).toLocaleDateString() : "Recently posted"}</span>
          <motion.span
            className="inline-flex items-center gap-1 font-semibold text-brand-700"
            whileHover={{ gap: "8px" }}
            transition={{ type: "spring", stiffness: 400, damping: 20 }}
          >
            View details <Icon.ArrowRight size={14} />
          </motion.span>
        </div>
      </Link>
    </motion.div>
  );
}
