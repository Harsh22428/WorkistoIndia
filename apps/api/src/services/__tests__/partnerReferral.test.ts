import { describe, it, expect } from "vitest";
import { resolvePartnerReferrer } from "../partnerReferral";

/** Minimal Supabase stand-in: resolves users.referral_code → { id, role }. */
function fakeAdmin(codes: Record<string, { id: number; role: string }>) {
  return {
    from() {
      let wanted: string | null = null;
      const builder: any = {
        select: () => builder,
        eq: (_col: string, val: string) => { wanted = val; return builder; },
        maybeSingle: async () => ({ data: (wanted && codes[wanted]) || null }),
      };
      return builder;
    },
  } as any;
}

const ARC = fakeAdmin({ SHAR123A: { id: 10, role: "registration_partner" } });
const BD = fakeAdmin({ RADHEY206B: { id: 84, role: "bd_partner" } });

describe("resolvePartnerReferrer", () => {
  it("ignores an empty or unknown code instead of failing signup", async () => {
    expect(await resolvePartnerReferrer(ARC, "", "candidate")).toBeNull();
    expect(await resolvePartnerReferrer(ARC, undefined, "candidate")).toBeNull();
    expect(await resolvePartnerReferrer(ARC, "NOPE999A", "candidate")).toBeNull();
  });

  it("matches codes case-insensitively and ignores surrounding spaces", async () => {
    expect(await resolvePartnerReferrer(ARC, "  shar123a ", "candidate")).toBe(10);
  });

  it("lets an ARC code refer a candidate", async () => {
    expect(await resolvePartnerReferrer(ARC, "SHAR123A", "candidate")).toBe(10);
  });

  it("rejects an ARC code used anywhere but candidate signup", async () => {
    await expect(resolvePartnerReferrer(ARC, "SHAR123A", "employer")).rejects.toThrow("arc_code_only_for_candidates");
    await expect(resolvePartnerReferrer(ARC, "SHAR123A", "arc")).rejects.toThrow("arc_code_only_for_candidates");
  });

  it("lets a BD code refer ARC, candidates, and employers", async () => {
    // BD partners work the whole funnel — none of these combos is restricted.
    for (const role of ["arc", "candidate", "employer"] as const) {
      expect(await resolvePartnerReferrer(BD, "RADHEY206B", role)).toBe(84);
    }
  });

  it("treats a non-partner's code as no referral at all", async () => {
    const employer = fakeAdmin({ EMP123: { id: 5, role: "employer" } });
    expect(await resolvePartnerReferrer(employer, "EMP123", "candidate")).toBeNull();
  });
});
