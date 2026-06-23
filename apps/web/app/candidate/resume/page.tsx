// Screen 8 — Resume Management
"use client";
import { useState, useRef } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { api, apiForm } from "@/lib/api";
import { Card, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Badge } from "@/components/ui/Badge";

// Each template needs Resume Maker; HR/ATS formats need their own plan flag.
const TEMPLATES = [
  { v: "simple", l: "Simple ATS", d: "Clean black-on-white. Best for parsers.", flag: "resume_maker" },
  { v: "modern", l: "Modern", d: "Two-column with subtle blue accents.", flag: "resume_maker" },
  { v: "corporate", l: "Corporate (HR)", d: "Formal serif HR-format layout.", flag: "hr_cv" },
  { v: "ats", l: "ATS-optimised", d: "Parser-perfect, Premium format.", flag: "ats_cv" },
] as const;

export default function ResumePage() {
  const { data, refetch } = useQuery({ queryKey: ["candidate-resume"], queryFn: () => api("/api/candidate/resume") });
  const { data: ent } = useQuery({ queryKey: ["candidate-ent"], queryFn: () => api("/api/candidate/entitlements") });
  const features: Record<string, boolean> = ent?.features ?? {};
  const hasResumeMaker = features.resume_maker === true;
  const tplLocked = (t: (typeof TEMPLATES)[number]) => !hasResumeMaker || features[t.flag] !== true;
  const [tab, setTab] = useState<"upload" | "generate">("upload");
  const [tpl, setTpl] = useState<"simple" | "modern" | "corporate" | "ats">("simple");
  const fileRef = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const MAX_SIZE = 10 * 1024 * 1024; // keep in sync with API multer limit
  const upload = useMutation({
    mutationFn: async (file: File) => { const fd = new FormData(); fd.append("file", file); return apiForm("/api/candidate/resume-upload", fd); },
    onSuccess: () => refetch(),
  });
  // Only PDFs are accepted (the ATS analyzer is PDF-based) and must be <= 10 MB.
  const pickFile = (file?: File | null) => {
    if (!file) return;
    setFileError(null);
    const isPdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
    if (!isPdf) { setFileError("Please upload a PDF file."); return; }
    if (file.size > MAX_SIZE) { setFileError("Resume must be 10 MB or smaller."); return; }
    upload.mutate(file);
  };
  const generate = useMutation({ mutationFn: () => api("/api/candidate/generate-resume", { method: "POST", body: JSON.stringify({ template: tpl }) }), onSuccess: () => refetch() });

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <Card>
        <CardHeader title="Your resume" description="Upload your existing resume or generate an ATS-friendly one in seconds." />

        <div className="grid grid-cols-2 rounded-xl bg-ink-100 p-1">
          <button onClick={() => setTab("upload")} className={`rounded-lg py-2 text-sm font-semibold transition ${tab === "upload" ? "bg-white text-ink-900 shadow-sm" : "text-ink-500"}`}>
            <Icon.Upload size={14} className="mr-1 inline" /> Upload existing
          </button>
          <button onClick={() => setTab("generate")} className={`rounded-lg py-2 text-sm font-semibold transition ${tab === "generate" ? "bg-white text-ink-900 shadow-sm" : "text-ink-500"}`}>
            <Icon.Sparkles size={14} className="mr-1 inline" /> Generate ATS
          </button>
        </div>

        {tab === "upload" ? (
          <div className="mt-5">
            <div
              onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
              onDragLeave={() => setDrag(false)}
              onDrop={(e) => { e.preventDefault(); setDrag(false); pickFile(e.dataTransfer.files?.[0]); }}
              className={`flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed p-8 text-center transition ${drag ? "border-brand bg-brand-50" : "border-ink-200 bg-ink-50"}`}
            >
              <div className="grid h-12 w-12 place-items-center rounded-2xl bg-white text-brand-700 shadow-soft"><Icon.Upload /></div>
              <div className="font-semibold text-ink-900">Drag & drop your resume</div>
              <div className="text-sm text-ink-500">PDF up to 10 MB</div>
              <input ref={fileRef} type="file" accept=".pdf,application/pdf" hidden onChange={(e) => { pickFile(e.target.files?.[0]); e.target.value = ""; }} />
              <Button type="button" onClick={() => fileRef.current?.click()} loading={upload.isPending} className="mt-2">Browse files</Button>
            </div>
            {fileError && <p className="mt-3 text-sm text-danger-600">{fileError}</p>}
            {upload.isError && <p className="mt-3 text-sm text-danger-600">Upload failed. Try again.</p>}
            {upload.isSuccess && <p className="mt-3 text-sm text-success-700">Resume uploaded.</p>}
          </div>
        ) : (
          <div className="mt-5 space-y-4">
            <div>
              <div className="label mb-2">Pick a template</div>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                {TEMPLATES.map((t) => {
                  const active = tpl === t.v;
                  const locked = tplLocked(t);
                  return (
                    <button key={t.v} type="button" onClick={() => setTpl(t.v)} className={`relative rounded-2xl border p-3 text-left transition ${active ? "border-brand bg-brand-50" : "border-ink-100 hover:border-ink-200"} ${locked ? "opacity-60" : ""}`}>
                      {locked && <span className="absolute right-2 top-2"><Badge tone="muted">🔒 Plan</Badge></span>}
                      <div className="aspect-[3/4] overflow-hidden rounded-lg border border-ink-100 bg-white">
                        <div className={`h-full w-full ${t.v === "modern" ? "bg-gradient-to-r from-brand-100 via-white to-white" : t.v === "corporate" ? "bg-[linear-gradient(to_right,#1e293b_25%,white_25%)]" : "bg-white"}`}>
                          <div className="space-y-1 p-3">
                            <div className="h-2 w-1/2 rounded bg-ink-300" />
                            <div className="h-1.5 w-1/3 rounded bg-ink-200" />
                            <div className="mt-3 h-1 w-3/4 rounded bg-ink-100" />
                            <div className="h-1 w-2/3 rounded bg-ink-100" />
                            <div className="h-1 w-1/2 rounded bg-ink-100" />
                          </div>
                        </div>
                      </div>
                      <div className="mt-2 flex items-center justify-between">
                        <div className="text-sm font-semibold">{t.l}</div>
                        {active && <Icon.Check className="text-brand-700" size={16} />}
                      </div>
                      <div className="text-xs text-ink-500">{t.d}</div>
                    </button>
                  );
                })}
              </div>
            </div>
            {tplLocked(TEMPLATES.find((t) => t.v === tpl)!) ? (
              <a href="/candidate/booster" className="inline-flex"><Button leftIcon={<Icon.Sparkles size={14} />}>Unlock Resume Maker — upgrade</Button></a>
            ) : (
              <Button onClick={() => generate.mutate()} loading={generate.isPending} leftIcon={<Icon.Sparkles size={14} />}>Generate PDF</Button>
            )}
            {generate.isError && (
              <p className="text-sm text-danger-600">
                This template needs a higher plan. <a href="/candidate/booster" className="link font-semibold">See plans →</a>
              </p>
            )}
            {generate.data?.url && (
              <a className="link inline-flex items-center gap-1 text-sm" href={generate.data.url} target="_blank" rel="noreferrer">
                <Icon.Download size={14} /> Download generated PDF
              </a>
            )}
          </div>
        )}
      </Card>

      <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
        <Card>
          <CardHeader title="Current resume" />
          {data?.resume ? (
            <div className="space-y-3">
              <div className="flex items-center gap-3 rounded-2xl border border-ink-100 bg-ink-50 p-3">
                <div className="grid h-10 w-10 place-items-center rounded-xl bg-white text-brand-700 shadow-soft"><Icon.Document size={16}/></div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-semibold">{data.resume.resume_file?.split("/").pop() ?? "resume.pdf"}</div>
                  <div className="text-xs text-ink-500">Uploaded {data.resume.created_at ? new Date(data.resume.created_at).toLocaleDateString() : "recently"}</div>
                </div>
                <a className="btn-icon btn-outline" href={data.resume.resume_file} target="_blank" rel="noreferrer" aria-label="View"><Icon.Eye /></a>
              </div>
              <div className="rounded-2xl bg-brand-50 p-3">
                <div className="flex items-center justify-between">
                  <div className="text-xs font-semibold uppercase tracking-wide text-brand-700">ATS score</div>
                  <Badge tone="brand">{data.resume.resume_score ?? 0}/100</Badge>
                </div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white">
                  <div className="h-full rounded-full bg-brand" style={{ width: `${data.resume.resume_score ?? 0}%` }} />
                </div>
                <a href="/candidate/analyzer" className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-brand-700">See full analysis <Icon.ArrowRight size={14}/></a>
              </div>
            </div>
          ) : (
            <div className="text-sm text-ink-500">No resume uploaded yet.</div>
          )}
        </Card>
      </aside>
    </div>
  );
}
