import * as React from "react";

type Props = React.HTMLAttributes<HTMLDivElement> & {
  as?: "div" | "section" | "article";
  variant?: "default" | "hover" | "muted" | "outline";
  padding?: "sm" | "md" | "lg" | "none";
};

const VARIANT = {
  default: "card",
  hover: "card-hover",
  muted: "surface-muted p-5",
  outline: "rounded-2xl border border-ink-100 bg-white p-5",
};
const PADDING = { none: "p-0", sm: "p-3", md: "p-5", lg: "p-6 md:p-8" };

export function Card({ as: Tag = "div", variant = "default", padding, className = "", children, ...rest }: Props) {
  const base = VARIANT[variant];
  const pad = padding ? PADDING[padding] : "";
  return <Tag {...rest} className={[base, pad, className].filter(Boolean).join(" ")}>{children}</Tag>;
}

export function CardHeader({ title, description, action, className = "" }: { title: React.ReactNode; description?: React.ReactNode; action?: React.ReactNode; className?: string; }) {
  return (
    <div className={`mb-4 flex flex-wrap items-start justify-between gap-3 ${className}`}>
      <div>
        <h3 className="text-base font-semibold text-ink-900 md:text-lg">{title}</h3>
        {description && <p className="mt-1 text-sm text-ink-500">{description}</p>}
      </div>
      {action}
    </div>
  );
}
