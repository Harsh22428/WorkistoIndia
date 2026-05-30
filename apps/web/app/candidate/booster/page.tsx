// Screen 13 — Profile Booster
"use client";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { payWithRazorpay } from "@/lib/razorpay";

export default function Booster() {
  const { data } = useQuery({ queryKey: ["boost-plans"], queryFn: () => api("/api/plans?plan_type=candidate") });
  const boosts = (data?.plans ?? []).filter((p: any) => p.payment_type === "profile_boost");
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold">Profile Booster</h1>
      <p className="text-gray-600">Appear at the top of recruiter searches. More views → more interviews.</p>
      <div className="grid gap-4 md:grid-cols-3">
        {boosts.map((p: any) => (
          <div key={p.id} className="card flex flex-col">
            <div className="font-semibold">{p.plan_name}</div>
            <div className="mt-1 text-2xl font-bold text-brand">₹{p.price}</div>
            <div className="text-sm text-gray-500">{p.duration} days</div>
            <ul className="mt-2 flex-1 list-inside list-disc text-sm">{(p.features ?? []).map((f: string) => <li key={f}>{f}</li>)}</ul>
            <button className="btn-primary mt-3" onClick={() => payWithRazorpay({ plan_id: p.id, payment_type: "profile_boost" })}>Boost Now</button>
          </div>
        ))}
      </div>
    </div>
  );
}
