// Screen 9 — Resume Analyzer
"use client";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";

export default function Analyzer() {
  const { data } = useQuery({ queryKey: ["resume-analysis"], queryFn: () => api("/api/candidate/analyze-resume") });
  const a = data?.analysis;
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold">Resume Analyzer</h1>
      {!a ? <div className="card">Upload a resume to get a score.</div> : (
        <>
          <div className="card">
            <div className="text-3xl font-bold">{data.score}<span className="text-gray-400 text-lg">/100</span></div>
            <div className="mt-2 grid grid-cols-2 gap-2 text-sm md:grid-cols-5">
              <Fact label="Keywords" v={a.factors.keyword_match} max={30} />
              <Fact label="Skills" v={a.factors.skills_section} max={20} />
              <Fact label="Experience" v={a.factors.experience_clarity} max={20} />
              <Fact label="Formatting" v={a.factors.formatting} max={15} />
              <Fact label="Summary" v={a.factors.summary_section} max={15} />
            </div>
          </div>
          <div className="card">
            <div className="font-semibold">Suggestions</div>
            <ul className="mt-2 list-inside list-disc text-sm">{a.suggestions.map((s: string, i: number) => <li key={i}>{s}</li>)}</ul>
          </div>
          <div className="card">
            <div className="font-semibold">Missing keywords</div>
            <div className="mt-2 flex flex-wrap gap-2">{a.missing_keywords.map((k: string) => <span key={k} className="badge bg-red-100 text-red-700">{k}</span>)}</div>
          </div>
        </>
      )}
    </div>
  );
}
function Fact({ label, v, max }: { label: string; v: number; max: number }) {
  return <div className="rounded bg-gray-50 p-2"><div className="text-xs text-gray-500">{label}</div><div className="font-semibold">{v}/{max}</div></div>;
}
