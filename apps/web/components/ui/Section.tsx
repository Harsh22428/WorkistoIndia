"use client";
import * as React from "react";
import { FadeUp } from "@/components/motion";

export function Container({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`container-app ${className}`}>{children}</div>;
}

export function Section({
  eyebrow, title, description, children, action, id, className = "",
}: {
  eyebrow?: string;
  title?: React.ReactNode;
  description?: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
  id?: string;
  className?: string;
}) {
  const hasHeader = eyebrow || title || description || action;
  return (
    <section id={id} className={`section ${className}`}>
      <Container>
        {hasHeader && (
          <FadeUp className="mb-8 flex flex-wrap items-end justify-between gap-4 md:mb-12">
            <div className="max-w-2xl">
              {eyebrow && <div className="strip-title mb-2">{eyebrow}</div>}
              {title && <h2 className="text-balance">{title}</h2>}
              {description && <p className="mt-3 text-base text-ink-600 md:text-lg">{description}</p>}
            </div>
            {action}
          </FadeUp>
        )}
        {children}
      </Container>
    </section>
  );
}

export function EmptyState({
  icon, title, description, action, className = "",
}: {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`flex flex-col items-center justify-center rounded-2xl border border-dashed border-ink-200 bg-white p-10 text-center ${className}`}>
      {icon && <div className="mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-brand-50 text-brand-700">{icon}</div>}
      <h3 className="text-lg font-semibold">{title}</h3>
      {description && <p className="mt-1 max-w-sm text-sm text-ink-500">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`skeleton ${className}`} />;
}
