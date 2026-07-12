"use client";
import { useState } from "react";
import { Icon } from "./Icon";

// Shared Indian-mobile input used across every registration flow. The platform
// is India-only, so a mobile is always a bare 10-digit number (leading 6–9) and
// the "+91" country code is shown as a fixed, non-editable prefix.
//
// The field is hard-capped at 10 digits: non-digits are stripped, a pasted
// country/trunk prefix (91… / 0…) is peeled off, and anything beyond 10 digits
// is rejected while surfacing an inline error — the user physically cannot enter
// an 11th digit, and is told why. `value`/`onChange` carry the bare 10 digits;
// the API's normalizeIndianMobile() accepts that form directly.
export function MobileInput({
  value,
  onChange,
  label = "Mobile (WhatsApp)",
  hint = "10-digit number — no +91 needed.",
  error,
  required,
  autoFocus,
  className = "",
}: {
  value: string;
  onChange: (digits: string) => void;
  label?: string;
  hint?: string;
  error?: string;
  required?: boolean;
  autoFocus?: boolean;
  className?: string;
}) {
  const [overflow, setOverflow] = useState(false);

  function handle(e: React.ChangeEvent<HTMLInputElement>) {
    let digits = e.target.value.replace(/\D/g, "");
    // Tolerate a pasted prefix so "+91 98765 43210" or "098765 43210" still
    // resolve to the bare 10-digit number instead of tripping the overflow guard.
    if (digits.length > 10 && digits.startsWith("91")) digits = digits.slice(2);
    else if (digits.length > 10 && digits.startsWith("0")) digits = digits.slice(1);
    // More than 10 digits after normalization → block the extra input and warn.
    setOverflow(digits.length > 10);
    onChange(digits.slice(0, 10));
  }

  const shownError = overflow ? "Mobile number must be exactly 10 digits." : error;

  return (
    <div className="field">
      {label && <label className="label">{label}</label>}
      <div className="flex">
        <span className="inline-flex shrink-0 select-none items-center gap-1 whitespace-nowrap rounded-l-xl border border-r-0 border-ink-200 bg-ink-50 px-3 text-sm font-medium text-ink-500">
          <Icon.Phone size={14} /> +91
        </span>
        <input
          className={`input min-w-0 flex-1 rounded-l-none ${shownError ? "border-danger-500 focus:border-danger-500" : ""} ${className}`}
          inputMode="numeric"
          autoComplete="tel-national"
          placeholder="98765 43210"
          value={value}
          onChange={handle}
          autoFocus={autoFocus}
          required={required}
        />
      </div>
      {shownError ? <p className="error-text">{shownError}</p> : hint ? <p className="help">{hint}</p> : null}
    </div>
  );
}
