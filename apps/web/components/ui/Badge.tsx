import * as React from "react";

type Tone = "brand" | "accent" | "success" | "warning" | "danger" | "muted";
const TONES: Record<Tone, string> = {
  brand: "badge-brand",
  accent: "badge-accent",
  success: "badge-success",
  warning: "badge-warning",
  danger: "badge-danger",
  muted: "badge-muted",
};

export function Badge({ tone = "muted", icon, children, className = "" }: { tone?: Tone; icon?: React.ReactNode; children: React.ReactNode; className?: string; }) {
  return (
    <span className={`${TONES[tone]} ${className}`}>
      {icon}
      {children}
    </span>
  );
}
