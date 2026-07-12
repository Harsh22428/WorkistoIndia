"use client";
import * as React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Icon } from "@/components/ui/Icon";

export type FaqItem = { q: string; a: string };

// Homepage FAQ. Shows the first `previewCount` questions and reveals the rest
// behind a "Show all" toggle so the section stays scannable on first load.
// One item open at a time (classic accordion) — keeps the page short and the
// focus on a single answer.
export function FaqAccordion({
  items,
  previewCount = 5,
}: {
  items: FaqItem[];
  previewCount?: number;
}) {
  const [openIndex, setOpenIndex] = React.useState<number | null>(null);
  const [showAll, setShowAll] = React.useState(false);

  const hasMore = items.length > previewCount;
  const visible = showAll ? items : items.slice(0, previewCount);

  return (
    <div className="mx-auto max-w-3xl">
      <div className="divide-y divide-ink-100 overflow-hidden rounded-3xl border border-ink-100 bg-white">
        {visible.map((item, i) => {
          const open = openIndex === i;
          return (
            <div key={item.q}>
              <h3>
                <button
                  type="button"
                  onClick={() => setOpenIndex(open ? null : i)}
                  aria-expanded={open}
                  className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition hover:bg-ink-50 md:px-6"
                >
                  <span className="font-display text-base font-semibold text-ink-900 md:text-lg">{item.q}</span>
                  <span
                    className={`grid h-8 w-8 shrink-0 place-items-center rounded-full border transition ${
                      open ? "rotate-180 border-brand bg-brand text-white" : "border-ink-200 text-ink-500"
                    }`}
                  >
                    <Icon.ChevronDown size={16} />
                  </span>
                </button>
              </h3>
              <AnimatePresence initial={false}>
                {open && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                    className="overflow-hidden"
                  >
                    <p className="px-5 pb-5 text-sm leading-relaxed text-ink-600 md:px-6 md:text-base">{item.a}</p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </div>

      {hasMore && (
        <div className="mt-5 text-center">
          <button
            type="button"
            onClick={() => setShowAll((v) => !v)}
            className="chip text-sm font-medium"
          >
            {showAll ? "Show less ↑" : `Show all ${items.length} questions ↓`}
          </button>
        </div>
      )}
    </div>
  );
}
