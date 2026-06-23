// Screen 9 — Resume Analyzer
"use client";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Card, CardHeader } from "@/components/ui/Card";
import { EmptyState, Skeleton } from "@/components/ui/Section";
import { Icon } from "@/components/ui/Icon";
import { Button } from "@/components/ui/Button";

const FACTORS: { key: string; label: string; max: number }[] = [
  { key: "keyword_match", label: "Keywords", max: 30 },
  { key: "skills_section", label: "Skills section", max: 20 },
  { key: "experience_clarity", label: "Experience clarity", max: 20 },
  { key: "formatting", label: "Formatting", max: 15 },
  { key: "summary_section", label: "Summary", max: 15 },
];

function scoreTone(pct: number) {
  if (pct >= 0.8) return { text: "text-success-600", bar: "bg-success-500", label: "Strong" };
  if (pct >= 0.5) return { text: "text-warning-600", bar: "bg-warning-500", label: "Needs work" };
  return { text: "text-danger-600", bar: "bg-danger-500", label: "Weak" };
}

export default function Analyzer() {
  const { data, isLoading } = useQuery({ queryKey: ["resume-analysis"], queryFn: () => api("/api/candidate/analyze-resume") });
  const a = data?.analysis;
  const score: number = data?.score ?? 0;
  const overall = scoreTone(score / 100);

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-40 rounded-2xl" />
        <Skeleton className="h-48 rounded-2xl" />
      </div>
    );
  }

  if (!a) {
    return (
      <Card>
        <CardHeader title="Resume analyzer" description="See how your resume scores against ATS checks." />
        <EmptyState
          icon={<Icon.Document />}
          title="No resume to analyze yet"
          description="Upload a PDF resume and we'll score keywords, structure, and formatting — then tell you exactly what to fix."
          action={<Button href="/candidate/resume" size="sm">Upload resume</Button>}
        />
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <Card>
        <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-center">
          <div className="flex flex-col items-center">
            <div className={`font-display text-5xl font-bold ${overall.text}`}>
              {score}<span className="text-2xl text-ink-300">/100</span>
            </div>
            <span className={`mt-1 text-sm font-semibold ${overall.text}`}>{overall.label}</span>
          </div>
          <div className="w-full flex-1 space-y-3">
            {FACTORS.map((f) => {
              const v = a.factors?.[f.key] ?? 0;
              const pct = Math.max(0, Math.min(1, v / f.max));
              const tone = scoreTone(pct);
              return (
                <div key={f.key}>
                  <div className="mb-1 flex justify-between text-xs text-ink-600">
                    <span>{f.label}</span>
                    <span className="font-semibold">{v}/{f.max}</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-ink-100">
                    <div className={`h-full rounded-full ${tone.bar}`} style={{ width: `${pct * 100}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </Card>

      {data?.tips_locked && (
        <Card>
          <div className="flex flex-col items-start gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="font-semibold text-ink-900">🔒 Score improvement tips</div>
              <p className="text-sm text-ink-500">See exactly what to fix — suggestions and missing keywords — with a Basic plan or higher.</p>
            </div>
            <Button href="/candidate/booster" size="sm" leftIcon={<Icon.Sparkles size={14} />}>Unlock tips</Button>
          </div>
        </Card>
      )}

      {Array.isArray(a.suggestions) && a.suggestions.length > 0 && (
        <Card>
          <CardHeader title="Suggestions" description="Quick wins to raise your score." />
          <ul className="space-y-2 text-sm">
            {a.suggestions.map((s: string, i: number) => (
              <li key={i} className="flex items-start gap-2">
                <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-brand-50 text-brand-700">
                  <Icon.ArrowRight size={12} />
                </span>
                <span className="text-ink-700">{s}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {Array.isArray(a.missing_keywords) && a.missing_keywords.length > 0 && (
        <Card>
          <CardHeader title="Missing keywords" description="Recruiters and ATS filters look for these." />
          <div className="flex flex-wrap gap-2">
            {a.missing_keywords.map((k: string) => (
              <span key={k} className="badge-danger">{k}</span>
            ))}
          </div>
        </Card>
      )}

      <div className="flex justify-end">
        <Button href="/candidate/resume" variant="outline" size="sm" leftIcon={<Icon.Upload size={14} />}>
          Upload a new version
        </Button>
      </div>
    </div>
  );
}
