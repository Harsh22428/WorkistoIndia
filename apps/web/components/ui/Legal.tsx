// Shared building blocks for legal pages (Terms, Privacy, Refund).
// Renders copy as numbered "section cards" for a scannable, polished look.
import * as React from "react";
import { Icon } from "@/components/ui/Icon";

/** A single numbered clause rendered as a card. */
export function LegalSection({
  number,
  title,
  children,
}: {
  number?: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="card scroll-mt-24">
      <div className="flex items-start gap-3">
        {number && (
          <span className="mt-0.5 inline-flex shrink-0 items-center justify-center rounded-xl bg-brand-50 px-2.5 py-1 font-display text-sm font-bold text-brand-700 tabular-nums">
            {number}
          </span>
        )}
        <h2 className="font-display text-lg font-bold text-ink-900 md:text-xl">{title}</h2>
      </div>
      <div className="mt-3 space-y-3 text-sm leading-relaxed text-ink-600 md:pl-[3.25rem]">
        {children}
      </div>
    </section>
  );
}

type ListTone = "check" | "cross" | "dot";

/** A styled list with per-item marker icons. */
export function LegalList({
  items,
  tone = "dot",
}: {
  items: React.ReactNode[];
  tone?: ListTone;
}) {
  return (
    <ul className="space-y-2">
      {items.map((item, i) => (
        <li key={i} className="flex items-start gap-2.5">
          <Marker tone={tone} />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

function Marker({ tone }: { tone: ListTone }) {
  if (tone === "check") {
    return (
      <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-success-50 text-success-700">
        <Icon.Check size={13} />
      </span>
    );
  }
  if (tone === "cross") {
    return (
      <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-danger-50 text-danger-600">
        <svg width={12} height={12} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round">
          <path d="M6 6l12 12M18 6 6 18" />
        </svg>
      </span>
    );
  }
  return <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-400" />;
}

/** Shared page header for legal pages. */
export function LegalHeader({
  title,
  children,
}: {
  title: string;
  children?: React.ReactNode;
}) {
  return (
    <section className="border-b border-ink-100 bg-gradient-to-b from-brand-50/60 to-white">
      <div className="container-app py-12 md:py-16">
        <span className="badge-brand">Legal</span>
        <h1 className="mt-4 font-display text-3xl font-bold text-ink-900 md:text-5xl">{title}</h1>
        {children && <p className="mt-3 max-w-3xl text-ink-600">{children}</p>}
      </div>
    </section>
  );
}

/** Highlighted callout for important notes (e.g. the 7-day window). */
export function LegalCallout({
  tone = "brand",
  children,
}: {
  tone?: "brand" | "warning";
  children: React.ReactNode;
}) {
  const styles =
    tone === "warning"
      ? "border-warning-100 bg-warning-50/70 text-warning-600"
      : "border-brand-100 bg-brand-50/70 text-brand-800";
  return (
    <div className={`rounded-xl border px-4 py-3 text-sm font-medium ${styles}`}>{children}</div>
  );
}
