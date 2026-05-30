import * as React from "react";

export function Stat({
  label, value, hint, icon, tone = "brand", trend,
}: {
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  icon?: React.ReactNode;
  tone?: "brand" | "accent" | "success" | "warning" | "danger" | "muted";
  trend?: { value: string; up?: boolean };
}) {
  const TONE = {
    brand: "bg-brand-50 text-brand-700",
    accent: "bg-accent-50 text-accent-700",
    success: "bg-success-50 text-success-700",
    warning: "bg-warning-50 text-warning-600",
    danger: "bg-danger-50 text-danger-600",
    muted: "bg-ink-100 text-ink-700",
  }[tone];
  return (
    <div className="stat">
      <div className="flex items-center justify-between">
        <span className="stat-label">{label}</span>
        {icon && <span className={`grid h-9 w-9 place-items-center rounded-xl ${TONE}`}>{icon}</span>}
      </div>
      <div className="stat-value">{value}</div>
      <div className="flex items-center gap-2 text-xs text-ink-500">
        {trend && (
          <span className={`inline-flex items-center gap-0.5 font-semibold ${trend.up ? "text-success-600" : "text-danger-600"}`}>
            {trend.up ? "▲" : "▼"} {trend.value}
          </span>
        )}
        {hint}
      </div>
    </div>
  );
}
