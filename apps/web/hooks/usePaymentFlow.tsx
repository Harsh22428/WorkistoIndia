"use client";

import { useState, useCallback } from "react";
import { api, apiErrorMessage } from "@/lib/api";
import { QrPaymentModal } from "@/components/payment/QrPaymentModal";

type PayInput = { plan_id?: number; payment_type: string; meta?: any };

type PayCallbacks = {
  onSuccess?: () => void;
  onError?: (message: string) => void;
  onDismiss?: () => void;
};

type QrOrder = {
  payment_id: number;
  gateway: "qr_code";
  amount: number;
  upi_id: string;
  qr_image_url: string;
  upi_uri: string;
  expiry_at: string;
};

export function usePaymentFlow() {
  const [qrOrder, setQrOrder] = useState<QrOrder | null>(null);
  const [callbacks, setCallbacks] = useState<PayCallbacks>({});

  const pay = useCallback(async (input: PayInput, cb: PayCallbacks = {}) => {
    const onError = cb.onError ?? ((m: string) => { try { window.alert(m); } catch {} });
    setCallbacks({ ...cb, onError });
    try {
      const order = await api<QrOrder>("/api/payment/create-order", {
        method: "POST",
        body: JSON.stringify({ ...input, gateway: "qr_code" }),
      });
      setQrOrder(order);
    } catch (e) {
      onError(apiErrorMessage(e));
    }
  }, []);

  const handleClose = useCallback(() => {
    setQrOrder(null);
    callbacks.onDismiss?.();
  }, [callbacks]);

  const handleSuccess = useCallback(() => {
    setQrOrder(null);
    callbacks.onSuccess?.();
  }, [callbacks]);

  const handleError = useCallback((message: string) => {
    setQrOrder(null);
    callbacks.onError?.(message);
  }, [callbacks]);

  const qrModal = qrOrder ? (
    <QrPaymentModal
      order={qrOrder}
      onClose={handleClose}
      onSuccess={handleSuccess}
      onError={handleError}
    />
  ) : null;

  return { pay, qrModal };
}
