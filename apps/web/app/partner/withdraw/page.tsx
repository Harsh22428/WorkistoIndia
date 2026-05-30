// Screen 30
"use client";
import { useMutation } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useState } from "react";

export default function Withdraw() {
  const [f, setF] = useState({ amount: "", account_holder: "", account_number: "", ifsc: "", bank_name: "" });
  const go = useMutation({
    mutationFn: () => api("/api/partner/withdraw", { method: "POST", body: JSON.stringify({
      amount: Number(f.amount),
      bank_details: { account_holder: f.account_holder, account_number: f.account_number, ifsc: f.ifsc, bank_name: f.bank_name },
    }) }),
  });
  return (
    <form className="card max-w-lg space-y-3" onSubmit={(e) => { e.preventDefault(); go.mutate(); }}>
      <h1 className="text-xl font-bold">Withdraw Request</h1>
      <input className="input" type="number" placeholder="Amount (₹)" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} required />
      <input className="input" placeholder="Account holder" value={f.account_holder} onChange={(e) => setF({ ...f, account_holder: e.target.value })} required />
      <input className="input" placeholder="Account number" value={f.account_number} onChange={(e) => setF({ ...f, account_number: e.target.value })} required />
      <input className="input" placeholder="IFSC" value={f.ifsc} onChange={(e) => setF({ ...f, ifsc: e.target.value })} required />
      <input className="input" placeholder="Bank name" value={f.bank_name} onChange={(e) => setF({ ...f, bank_name: e.target.value })} />
      <button className="btn-primary">Request Withdrawal</button>
      {go.isSuccess && <div className="text-sm text-green-700">Request submitted — processed within 5 business days.</div>}
    </form>
  );
}
