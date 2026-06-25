// Screen 17 — Company Profile
"use client";
import { useEffect, useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { api, apiErrorMessage } from "@/lib/api";
import { Card, CardHeader } from "@/components/ui/Card";
import { Input, Textarea } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Icon } from "@/components/ui/Icon";
import { Skeleton } from "@/components/ui/Section";
import { BasicProfileForm } from "@/components/BasicProfileForm";

type Form = {
  company_name: string;
  industry: string;
  company_description: string;
  website: string;
  location: string;
  company_logo: string;
  poster_designation: string;
};

const EMPTY: Form = { company_name: "", industry: "", company_description: "", website: "", location: "", company_logo: "", poster_designation: "" };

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
            <Input label="Location" value={f.location} onChange={set("location")} placeholder="City, State" />
          </div>
          <Input
            label="Your designation (optional)"
            value={f.poster_designation}
            onChange={set("poster_designation")}
            placeholder="e.g. HR Manager, Founder, Recruitment Head"
            hint="The role of the person posting jobs on behalf of the company. Not shown publicly."
          />
          <Textarea label="Description" rows={4} value={f.company_description} onChange={set("company_description")} hint="A short pitch about your company." />
          <div className="grid gap-4 md:grid-cols-2">
            <Input label="Website" type="url" value={f.website} onChange={set("website")} placeholder="https://…" />
            <Input label="Logo URL" type="url" value={f.company_logo} onChange={set("company_logo")} placeholder="https://…/logo.png" />
          </div>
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
    company_logo: e.company_logo ?? "",
    poster_designation: e.poster_designation ?? "",
  };
}
