// Screen 30 — Partner: Withdraw
"use client";
import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Card, CardHeader } from "@/components/ui/Card";
import { Stat } from "@/components/ui/Stat";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";

const EMPTY = { amount: "", account_holder: "", account_number: "", ifsc: "", bank_name: "" };

export default function Withdraw() {
  const dash = useQuery({ queryKey: ["partner-dash"], queryFn: () => api("/api/partner/dashboard") });
  const balance = Number(dash.data?.pending_balance ?? 0);
  const [f, setF] = useState(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const go = useMutation({
    mutationFn: () =>
      api("/api/partner/withdraw", {
        method: "POST",
        body: JSON.stringify({
          amount: Number(f.amount),
          bank_details: { account_holder: f.account_holder, account_number: f.account_number, ifsc: f.ifsc, bank_name: f.bank_name },
        }),
      }),
    onSuccess: () => { setF(EMPTY); dash.refetch(); },
  });

  const set = (k: keyof typeof EMPTY) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });

  function validate() {
    const er: Record<string, string> = {};
    const amt = Number(f.amount);
    if (!amt || amt <= 0) er.amount = "Enter an amount greater than 0";
    else if (amt > balance) er.amount = `You can withdraw at most ₹${balance.toLocaleString("en-IN")}`;
    if (!f.account_holder.trim()) er.account_holder = "Required";
    if (!/^\d{6,18}$/.test(f.account_number)) er.account_number = "Enter a valid account number";
    if (!/^[A-Za-z]{4}0[A-Za-z0-9]{6}$/.test(f.ifsc)) er.ifsc = "Enter a valid IFSC (e.g. HDFC0001234)";
    setErrors(er);
    return Object.keys(er).length === 0;
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (validate()) go.mutate();
  }

  return (
    <div className="max-w-lg space-y-4">
      <Stat label="Available to withdraw" value={`₹${balance.toLocaleString("en-IN")}`} icon={<Icon.Wallet size={18} />} tone="success" />

      <Card>
        <CardHeader title="Withdraw earnings" description="Request a payout to your bank account. Processed within 5 business days." />

        {go.isSuccess ? (
          <div className="rounded-2xl border border-success-100 bg-success-50 p-5 text-center">
            <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-full bg-success-100 text-success-600"><Icon.Check size={24} /></div>
            <div className="font-semibold text-ink-900">Withdrawal requested</div>
            <p className="mt-1 text-sm text-ink-600">We'll process it within 5 business days. Track status under Commissions.</p>
            <Button size="sm" className="mt-4" onClick={() => go.reset()}>Make another request</Button>
          </div>
        ) : balance <= 0 ? (
          <div className="rounded-xl bg-ink-50 p-4 text-sm text-ink-600">
            You have no balance available to withdraw yet. Earn commissions by registering candidates and employer leads.
          </div>
        ) : (
          <form className="space-y-4" onSubmit={submit}>
            <Input label="Amount (₹)" type="number" min={1} max={balance} value={f.amount} onChange={set("amount")} error={errors.amount} required />
            <Input label="Account holder name" value={f.account_holder} onChange={set("account_holder")} error={errors.account_holder} required />
            <div className="grid gap-4 md:grid-cols-2">
              <Input label="Account number" value={f.account_number} onChange={set("account_number")} error={errors.account_number} inputMode="numeric" required />
              <Input label="IFSC code" value={f.ifsc} onChange={(e) => setF({ ...f, ifsc: e.target.value.toUpperCase() })} error={errors.ifsc} required />
            </div>
            <Input label="Bank name" value={f.bank_name} onChange={set("bank_name")} placeholder="Optional" />

            <div className="flex items-center gap-3">
              <Button type="submit" loading={go.isPending}>Request withdrawal</Button>
              {go.isError && <span className="text-sm text-danger-600">{(go.error as Error)?.message || "Couldn't submit. Try again."}</span>}
            </div>
          </form>
        )}
      </Card>
    </div>
  );
}
