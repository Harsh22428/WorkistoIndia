// Screen — BD partner: refer an employer
"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { api } from "@/lib/api";
import { Card, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";

export default function ReferEmployerPage() {
  const t = useTranslations("partner");
  const router = useRouter();
  const { data } = useQuery({ queryKey: ["partner-dash"], queryFn: () => api("/api/partner/dashboard") });
  const d: any = data ?? {};
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (d.role && d.role !== "bd_partner") {
      router.replace("/partner");
    }
  }, [d.role, router]);

  const employerUrl = typeof window !== "undefined" && d.referral_code
    ? `${window.location.origin}/register?role=employer&ref=${d.referral_code}`
    : "";

  function copy() {
    if (!employerUrl) return;
    navigator.clipboard.writeText(employerUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <Card className="max-w-2xl">
      <CardHeader title={t("referEmployer.title")} description={t("referEmployer.description")} />

      <div className="space-y-4">
        <div className="rounded-xl border border-accent-100 bg-accent-50 p-4 text-sm text-accent-800">
          {t("referEmployer.why")}
        </div>

        <div className="flex flex-col gap-2 sm:flex-row">
          <input value={employerUrl} readOnly className="input flex-1 font-mono text-sm" />
          <Button onClick={copy} leftIcon={<Icon.Copy size={14} />} disabled={!employerUrl}>
            {copied ? t("referEmployer.copied") : t("referEmployer.copy")}
          </Button>
        </div>

        <p className="text-sm text-ink-500">
          {t("referEmployer.codeLabel")}{" "}
          <span className="font-display font-semibold text-ink-900">{d.referral_code ?? "—"}</span>
        </p>
      </div>
    </Card>
  );
}
