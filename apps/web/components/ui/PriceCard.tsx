import { Icon } from "./Icon";
import { Button } from "./Button";

export function PriceCard({
  name, price, duration, features = [], cta = "Get started", onCta, highlighted, badge,
}: {
  name: string;
  price: number;
  duration?: string | null;
  features?: string[];
  cta?: string;
  onCta?: () => void;
  highlighted?: boolean;
  badge?: string;
}) {
  return (
    <div className={[
      "relative flex h-full flex-col rounded-3xl border p-6 transition md:p-8",
      highlighted
        ? "border-brand-200 bg-gradient-to-br from-brand-50 to-white shadow-pop"
        : "border-ink-100 bg-white shadow-soft hover:-translate-y-0.5 hover:shadow-card",
    ].join(" ")}>
      {(badge || highlighted) && (
        <div className="absolute -top-3 left-6">
          <span className="badge-accent">{badge ?? "Popular"}</span>
        </div>
      )}
      <div className="font-display text-lg font-semibold text-ink-900">{name}</div>
      <div className="mt-3 flex items-end gap-1">
        <span className="font-display text-4xl font-bold text-ink-900">₹{price}</span>
        {duration && <span className="mb-1.5 text-sm text-ink-500">/ {duration}</span>}
      </div>
      <ul className="mt-5 flex-1 space-y-2.5 text-sm">
        {features.map((f) => (
          <li key={f} className="flex items-start gap-2">
            <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-success-50 text-success-600">
              <Icon.Check size={12} />
            </span>
            <span className="text-ink-700">{f}</span>
          </li>
        ))}
      </ul>
      <Button
        size="lg"
        variant={highlighted ? "primary" : "outline"}
        className="mt-6 w-full"
        onClick={onCta}
      >
        {cta}
      </Button>
    </div>
  );
}
