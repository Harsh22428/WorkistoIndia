import { supabaseAdmin } from "../lib/supabase";
import type { CommissionEvent } from "@workisto/shared";

export async function recordCommission(
  partnerId: number,
  event: CommissionEvent,
  referenceId?: number,
  opts: { package_amount?: number; salary?: number } = {},
) {
  const admin = supabaseAdmin();
  const { data: rules } = await admin.from("commission_rules").select("*").eq("event_type", event);
  const metric = opts.salary ?? opts.package_amount ?? 0;

  const rule = (rules ?? []).find((r: any) => {
    const minOk = metric >= Number(r.min_amount ?? 0);
    const maxOk = r.max_amount === null || metric < Number(r.max_amount);
    return minOk && maxOk;
  }) ?? (rules ?? [])[0];

  if (!rule) return;
  let amount = 0;
  if (rule.rate_flat) amount = Number(rule.rate_flat);
  else if (rule.rate_percent && metric) amount = (metric * Number(rule.rate_percent)) / 100;

  await admin.from("partner_commissions").insert({
    partner_id: partnerId, event_type: event, reference_id: referenceId, amount, status: "pending",
  });
}
