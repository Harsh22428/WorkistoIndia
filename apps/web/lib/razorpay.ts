"use client";
import { api } from "./api";

declare global { interface Window { Razorpay: any; } }

async function loadScript(): Promise<void> {
  if (typeof window === "undefined") return;
  if (window.Razorpay) return;
  await new Promise<void>((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.onload = () => resolve(); s.onerror = () => reject(new Error("razorpay_load_failed"));
    document.body.appendChild(s);
  });
}

export async function payWithRazorpay(input: { plan_id?: number; payment_type: string; meta?: any }) {
  await loadScript();
  const { order, payment_id, key_id } = await api("/api/payment/create-order", { method: "POST", body: JSON.stringify(input) });
  const rzp = new window.Razorpay({
    key: key_id, order_id: order.id, amount: order.amount, currency: "INR",
    name: "Workistoindia Staffing",
    handler: async (resp: any) => {
      await api("/api/payment/verify", { method: "POST", body: JSON.stringify({ ...resp, payment_id }) });
      window.location.reload();
    },
    theme: { color: "#0b5fff" },
  });
  rzp.open();
}
