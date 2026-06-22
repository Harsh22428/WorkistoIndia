"use client";
import { api, apiErrorMessage } from "./api";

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

type PayInput = { plan_id?: number; payment_type: string; meta?: any };
type PayCallbacks = {
  // Verification succeeded server-side. Defaults to reloading the page so the
  // freshly-granted plan/credits show up.
  onSuccess?: () => void;
  // Anything went wrong: script load, create-order, the gateway's
  // `payment.failed` event, or signature verification. `message` is already
  // user-readable. Defaults to a visible alert so failures are never silent.
  onError?: (message: string) => void;
  // User closed the checkout modal without paying.
  onDismiss?: () => void;
};

export async function payWithRazorpay(input: PayInput, cb: PayCallbacks = {}) {
  const onError = cb.onError ?? ((m: string) => { try { window.alert(m); } catch {} });
  const onSuccess = cb.onSuccess ?? (() => window.location.reload());

  try {
    await loadScript();
    const { order, payment_id, key_id } = await api("/api/payment/create-order", {
      method: "POST", body: JSON.stringify(input),
    });

    const rzp = new window.Razorpay({
      key: key_id, order_id: order.id, amount: order.amount, currency: "INR",
      name: "Workistoindia Staffing",
      handler: async (resp: any) => {
        // Hand the three Razorpay fields + our own payment row id to the server
        // for HMAC verification. Only the server flips the payment to 'success'.
        try {
          await api("/api/payment/verify", {
            method: "POST", body: JSON.stringify({ ...resp, payment_id }),
          });
          onSuccess();
        } catch (e) {
          onError(apiErrorMessage(e));
        }
      },
      modal: {
        // User dismissed the modal (clicked away / hit the back arrow) before
        // completing payment. Not an error — just let the caller know.
        ondismiss: () => { cb.onDismiss?.(); },
      },
      theme: { color: "#0b5fff" },
    });

    // Razorpay-side failure (card declined, UPI timeout, etc.). The modal stays
    // open for a retry, but surface the reason so the user understands.
    rzp.on("payment.failed", (resp: any) => {
      onError(resp?.error?.description || "Payment failed. Please try again.");
    });

    rzp.open();
  } catch (e) {
    // Script load or create-order failed — the modal never opened.
    onError(apiErrorMessage(e));
  }
}
