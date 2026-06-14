// Screen 27 — Partner: Register Candidate
"use client";
import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Card, CardHeader } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";

const EMPTY = { name: "", email: "", mobile: "", skills: "", location: "" };

export default function RegCand() {
  const [f, setF] = useState(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const go = useMutation({
    mutationFn: () =>
      api("/api/partner/register-candidate", {
        method: "POST",
        body: JSON.stringify({ ...f, skills: f.skills.split(",").map((s) => s.trim()).filter(Boolean) }),
      }),
    onSuccess: () => setF(EMPTY),
  });

  const set = (k: keyof typeof EMPTY) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });

  function validate() {
    const er: Record<string, string> = {};
    if (!f.name.trim()) er.name = "Name is required";
    if (!/^\S+@\S+\.\S+$/.test(f.email)) er.email = "Enter a valid email";
    if (!/^\d{10}$/.test(f.mobile)) er.mobile = "Enter a 10-digit mobile number";
    setErrors(er);
    return Object.keys(er).length === 0;
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (validate()) go.mutate();
  }

  return (
    <Card className="max-w-lg">
      <CardHeader title="Register a candidate" description="Sign up a job seeker. You earn a commission once they're registered." />

      {go.isSuccess ? (
        <div className="rounded-2xl border border-success-100 bg-success-50 p-5 text-center">
          <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-full bg-success-100 text-success-600">
            <Icon.Check size={24} />
          </div>
          <div className="font-semibold text-ink-900">Candidate registered</div>
          <p className="mt-1 text-sm text-ink-600">Your commission has been credited. You can check it under Commissions.</p>
          <div className="mt-4 flex justify-center gap-2">
            <Button size="sm" onClick={() => go.reset()}>Register another</Button>
            <Button size="sm" variant="outline" href="/partner/commissions">View commissions</Button>
          </div>
        </div>
      ) : (
        <form className="space-y-4" onSubmit={submit}>
          <Input label="Full name" value={f.name} onChange={set("name")} error={errors.name} required />
          <div className="grid gap-4 md:grid-cols-2">
            <Input label="Mobile" value={f.mobile} onChange={set("mobile")} error={errors.mobile} placeholder="10-digit number" inputMode="numeric" required />
            <Input label="Email" type="email" value={f.email} onChange={set("email")} error={errors.email} required />
          </div>
          <Input label="Skills" value={f.skills} onChange={set("skills")} hint="Comma separated, e.g. Sales, Tally, Excel" />
          <Input label="Location" value={f.location} onChange={set("location")} placeholder="City" />

          <div className="flex items-center gap-3">
            <Button type="submit" loading={go.isPending}>Register candidate</Button>
            {go.isError && <span className="text-sm text-danger-600">{(go.error as Error)?.message || "Couldn't register — email or mobile may already exist."}</span>}
          </div>
        </form>
      )}
    </Card>
  );
}
