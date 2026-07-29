// Screen 17 — Company Profile
"use client";
import { useEffect, useRef, useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { api, apiForm, apiErrorMessage } from "@/lib/api";
import { Card, CardHeader } from "@/components/ui/Card";
import { Field, Input, Textarea } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Icon } from "@/components/ui/Icon";
import { Skeleton } from "@/components/ui/Section";
import { BasicProfileForm } from "@/components/BasicProfileForm";

// `location` holds the company's FULL postal address (the DB column name is
// kept for backwards compatibility with job listings). The logo is NOT part of
// this form — it is uploaded separately, see LogoUpload below.
type Form = {
  company_name: string;
  industry: string;
  company_description: string;
  website: string;
  location: string;
  poster_designation: string;
};

const EMPTY: Form = { company_name: "", industry: "", company_description: "", website: "", location: "", poster_designation: "" };

export default function EmpProfile() {
  const { data, isLoading, refetch } = useQuery({ queryKey: ["emp-profile"], queryFn: () => api("/api/employer/profile") });
  const [f, setF] = useState<Form>(EMPTY);

  useEffect(() => {
    if (data?.employer) setF((prev) => ({ ...prev, ...pick(data.employer) }));
  }, [data]);

  const save = useMutation({
    mutationFn: () => api("/api/employer/profile", { method: "PUT", body: JSON.stringify(f) }),
    onSuccess: () => refetch(),
  });

  const emp = data?.employer;
  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });

  if (isLoading) return <Skeleton className="h-96 rounded-2xl" />;

  return (
    <div className="space-y-6">
      <BasicProfileForm />
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
      <Card>
        <CardHeader
          title="Company profile"
          description="This is what candidates see on your jobs."
          action={
            <div className="flex items-center gap-2">
              {emp?.verification_status === "verified" ? (
                <Badge tone="success" icon={<Icon.ShieldCheck size={12} />}>Verified</Badge>
              ) : (
                <Badge tone="warning">Pending verification</Badge>
              )}
              <span className="rounded-xl bg-warning-50 px-3 py-1.5 text-sm text-ink-700">
                Referral credits <b className="ml-1">{emp?.referral_credits ?? 0}</b>
              </span>
            </div>
          }
        />

        <div className="space-y-4">
          <Input label="Company name" value={f.company_name} onChange={set("company_name")} required />
          <div className="grid gap-4 md:grid-cols-2">
            <Input label="Industry" value={f.industry} onChange={set("industry")} placeholder="e.g. IT Services" />
            <Input label="Website" type="url" value={f.website} onChange={set("website")} placeholder="https://…" />
          </div>
          <Textarea
            label="Company address"
            rows={3}
            value={f.location}
            onChange={set("location")}
            placeholder={"Building / street\nArea, Landmark\nCity, State — PIN code"}
            hint="Your full office address. It helps us verify your company and shows candidates where the workplace is."
          />
          <Input
            label="Your designation (optional)"
            value={f.poster_designation}
            onChange={set("poster_designation")}
            placeholder="e.g. HR Manager, Founder, Recruitment Head"
            hint="The role of the person posting jobs on behalf of the company. Not shown publicly."
          />
          <Textarea label="Description" rows={4} value={f.company_description} onChange={set("company_description")} hint="A short pitch about your company." />
          <LogoUpload currentUrl={emp?.company_logo ?? null} onChanged={() => refetch()} />
        </div>

        <div className="mt-5 flex items-center gap-3">
          <Button type="submit" loading={save.isPending}>Save changes</Button>
          {save.isSuccess && <span className="text-sm text-success-600">✓ Saved</span>}
          {save.isError && <span className="text-sm text-danger-600">{apiErrorMessage(save.error)}</span>}
        </div>
      </Card>
    </form>
    </div>
  );
}

function pick(e: any): Partial<Form> {
  return {
    company_name: e.company_name ?? "",
    industry: e.industry ?? "",
    company_description: e.company_description ?? "",
    website: e.website ?? "",
    location: e.location ?? "",
    poster_designation: e.poster_designation ?? "",
  };
}

const LOGO_TYPES = ["image/jpeg", "image/png", "image/webp", "image/svg+xml"];
const LOGO_MAX = 2 * 1024 * 1024; // keep in sync with the API multer limit

// The logo is uploaded straight to storage rather than saved with the rest of
// the form, so it survives independently of "Save changes" and admins always
// see a file we host (a pasted URL could 404 or point anywhere).
function LogoUpload({ currentUrl, onChanged }: { currentUrl: string | null; onChanged: () => void }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);

  const upload = useMutation({
    mutationFn: (file: File) => {
      const fd = new FormData();
      fd.append("file", file);
      return apiForm<{ company_logo: string }>("/api/employer/logo-upload", fd);
    },
    onSuccess: () => onChanged(),
    onError: (e) => setError(apiErrorMessage(e)),
  });

  const remove = useMutation({
    mutationFn: () => api("/api/employer/logo", { method: "DELETE" }),
    onSuccess: () => onChanged(),
    onError: (e) => setError(apiErrorMessage(e)),
  });

  function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ""; // allow re-picking the same file after an error
    if (!file) return;
    setError(null);
    if (!LOGO_TYPES.includes(file.type)) { setError("Please choose a PNG, JPG, WEBP or SVG image."); return; }
    if (file.size > LOGO_MAX) { setError("Logo must be under 2 MB."); return; }
    upload.mutate(file);
  }

  const busy = upload.isPending || remove.isPending;

  return (
    <Field
      label="Company logo"
      hint="PNG, JPG, WEBP or SVG · up to 2 MB. Shown on your job posts and to our verification team."
      error={error ?? undefined}
    >
      <div className="flex items-center gap-4">
        {currentUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={currentUrl} alt="Company logo" className="h-20 w-20 rounded-xl border border-ink-100 object-contain p-1" />
        ) : (
          <div className="flex h-20 w-20 items-center justify-center rounded-xl border border-dashed border-ink-200 text-2xs text-ink-400">
            No logo
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          <input ref={fileRef} type="file" accept={LOGO_TYPES.join(",")} className="hidden" onChange={onPick} />
          <Button type="button" variant="outline" loading={upload.isPending} disabled={busy} onClick={() => fileRef.current?.click()}>
            {currentUrl ? "Replace logo" : "Upload logo"}
          </Button>
          {currentUrl && (
            <Button type="button" variant="ghost" disabled={busy} onClick={() => remove.mutate()}>
              Remove
            </Button>
          )}
        </div>
      </div>
    </Field>
  );
}
