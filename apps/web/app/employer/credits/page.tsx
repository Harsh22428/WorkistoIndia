// Screen 24 — Credits Purchase
"use client";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { payWithRazorpay } from "@/lib/razorpay";

export default function Credits() {
  const { data: emp } = useQuery({ queryKey: ["emp-p"], queryFn: () => api("/api/employer/profile") });
  const { data: plans } = useQuery({ queryKey: ["emp-plans"], queryFn: () => api("/api/plans?plan_type=employer") });
  const credits = (plans?.plans ?? []).filter((p: any) => p.payment_type === "employer_credits");
  return (
    <div className="space-y-4">
      <div className="card">Current credits: <b>{emp?.employer?.credits ?? 0}</b></div>
      <div className="grid gap-4 md:grid-cols-3">
        {credits.map((p: any) => (
          <div key={p.id} className="card">
            <div className="font-semibold">{p.plan_name}</div>
            <div className="text-2xl font-bold">₹{p.price}</div>
            <div className="text-sm text-gray-500">{p.credits} credits</div>
            <ul className="mt-2 list-inside list-disc text-sm">{(p.features ?? []).map((f: string) => <li key={f}>{f}</li>)}</ul>
            <button className="btn-primary mt-3 w-full" onClick={() => payWithRazorpay({ plan_id: p.id, payment_type: "employer_credits" })}>Buy</button>
          </div>
        ))}
      </div>
    </div>
  );
}
