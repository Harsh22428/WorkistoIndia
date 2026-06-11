"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { setLocale } from "@/app/actions/setLocale";

export function LanguageSwitcher() {
  const active = useLocale();
  const t = useTranslations("lang");
  const router = useRouter();
  const [pending, start] = useTransition();

  function change(next: "en" | "hi") {
    if (next === active) return;
    start(async () => {
      await setLocale(next);
      router.refresh();
    });
  }
  return (
    <div className="flex items-center gap-1 text-sm" aria-label={t("label")}>
      <button
        onClick={() => change("en")}
        disabled={pending}
        className={`min-h-[44px] min-w-[44px] rounded px-2 text-sm font-medium ${active === "en" ? "bg-brand text-white" : "text-ink-600 hover:bg-ink-100"}`}
      >
        EN
      </button>
      <button
        onClick={() => change("hi")}
        disabled={pending}
        className={`min-h-[44px] min-w-[44px] rounded px-2 text-sm font-medium ${active === "hi" ? "bg-brand text-white" : "text-ink-600 hover:bg-ink-100"}`}
      >
        हि
      </button>
    </div>
  );
}
