import { describe, it, expect } from "vitest";
import {
  isCandidatePlanExpired,
  candidateHasFeature,
  requireCandidateFeature,
  candidatePlanFlagMap,
} from "../entitlements";

// Plans mirroring the candidate seed: Basic (resume_maker/score_tips/job_alert)
// and Premium (adds direct_shortlist/ats_cv). Free = no plan row.
const PLANS = [
  { id: 1, feature_flags: { resume_maker: true, score_tips: true, job_alert: true } },
  { id: 2, feature_flags: { resume_maker: true, direct_shortlist: true, ats_cv: true } },
];

// Minimal Supabase-admin stub: supports the exact chains the helpers use —
// candidate_profiles.select().eq().maybeSingle(), plans.select().eq().maybeSingle(),
// and plans.select().in().
function mockAdmin({ profile }: { profile: any }) {
  return {
    from(table: string) {
      const filters: Record<string, any> = {};
      const builder: any = {
        select() { return builder; },
        eq(col: string, val: any) { filters[col] = val; return builder; },
        in(_col: string, ids: number[]) {
          return Promise.resolve({ data: PLANS.filter((p) => ids.includes(p.id)) });
        },
        maybeSingle() {
          if (table === "candidate_profiles") return Promise.resolve({ data: profile ?? null });
          if (table === "plans") return Promise.resolve({ data: PLANS.find((p) => p.id === filters.id) ?? null });
          return Promise.resolve({ data: null });
        },
      };
      return builder;
    },
  } as any;
}

const DAY = 86400 * 1000;

describe("isCandidatePlanExpired", () => {
  it("Free / no expiry never lapses", () => {
    expect(isCandidatePlanExpired({ current_plan_expiry: null })).toBe(false);
    expect(isCandidatePlanExpired({})).toBe(false);
  });
  it("future expiry is active", () => {
    expect(isCandidatePlanExpired({ current_plan_expiry: new Date(Date.now() + DAY).toISOString() })).toBe(false);
  });
  it("past expiry is lapsed", () => {
    expect(isCandidatePlanExpired({ current_plan_expiry: new Date(Date.now() - DAY).toISOString() })).toBe(true);
  });
});

describe("candidateHasFeature", () => {
  it("free candidate (no plan) → false", async () => {
    const admin = mockAdmin({ profile: { current_plan_id: null, current_plan_expiry: null } });
    expect(await candidateHasFeature(admin, 7, "resume_maker")).toBe(false);
  });
  it("active Basic plan grants its flag", async () => {
    const admin = mockAdmin({ profile: { current_plan_id: 1, current_plan_expiry: new Date(Date.now() + DAY).toISOString() } });
    expect(await candidateHasFeature(admin, 7, "resume_maker")).toBe(true);
  });
  it("active Basic plan does NOT grant a flag it lacks", async () => {
    const admin = mockAdmin({ profile: { current_plan_id: 1, current_plan_expiry: new Date(Date.now() + DAY).toISOString() } });
    expect(await candidateHasFeature(admin, 7, "direct_shortlist")).toBe(false);
  });
  it("expired plan grants nothing", async () => {
    const admin = mockAdmin({ profile: { current_plan_id: 2, current_plan_expiry: new Date(Date.now() - DAY).toISOString() } });
    expect(await candidateHasFeature(admin, 7, "ats_cv")).toBe(false);
  });
});

describe("requireCandidateFeature", () => {
  it("resolves when the active plan has the flag", async () => {
    const admin = mockAdmin({ profile: { current_plan_id: 2, current_plan_expiry: new Date(Date.now() + DAY).toISOString() } });
    await expect(requireCandidateFeature(admin, 7, "direct_shortlist")).resolves.toBeUndefined();
  });
  it("throws feature_locked when the flag is missing", async () => {
    const admin = mockAdmin({ profile: { current_plan_id: 1, current_plan_expiry: new Date(Date.now() + DAY).toISOString() } });
    await expect(requireCandidateFeature(admin, 7, "ats_cv")).rejects.toMatchObject({ status: 402, message: "feature_locked:ats_cv" });
  });
  it("throws plan_expired when the plan has lapsed", async () => {
    const admin = mockAdmin({ profile: { current_plan_id: 1, current_plan_expiry: new Date(Date.now() - DAY).toISOString() } });
    await expect(requireCandidateFeature(admin, 7, "resume_maker")).rejects.toMatchObject({ status: 402, message: "plan_expired" });
  });
  it("throws feature_locked for a free candidate", async () => {
    const admin = mockAdmin({ profile: { current_plan_id: null, current_plan_expiry: null } });
    await expect(requireCandidateFeature(admin, 7, "resume_maker")).rejects.toMatchObject({ status: 402 });
  });
});

describe("candidateHasFeature — edge cases", () => {
  it("missing candidate_profiles row → false (never throws)", async () => {
    const admin = mockAdmin({ profile: null });
    expect(await candidateHasFeature(admin, 7, "resume_maker")).toBe(false);
  });
  it("stale plan reference (plan_id not in plans) → false", async () => {
    const admin = mockAdmin({ profile: { current_plan_id: 999, current_plan_expiry: new Date(Date.now() + DAY).toISOString() } });
    expect(await candidateHasFeature(admin, 7, "resume_maker")).toBe(false);
  });
});

describe("candidatePlanFlagMap (cron batch gating)", () => {
  it("empty candidate set → empty map (cron over zero candidates is safe)", async () => {
    const map = await candidatePlanFlagMap(mockAdmin({ profile: null }), [], "job_alert");
    expect(map.size).toBe(0);
  });
  it("stale plan reference in a candidate row → false", async () => {
    const candidates = [{ user_id: 20, current_plan_id: 999, current_plan_expiry: new Date(Date.now() + DAY).toISOString() }];
    const map = await candidatePlanFlagMap(mockAdmin({ profile: null }), candidates as any, "job_alert");
    expect(map.get(20)).toBe(false);
  });
  it("maps each candidate to whether their active plan carries the flag", async () => {
    const now = Date.now();
    const candidates = [
      { user_id: 10, current_plan_id: 1, current_plan_expiry: new Date(now + DAY).toISOString() }, // Basic, active → job_alert
      { user_id: 11, current_plan_id: 2, current_plan_expiry: new Date(now + DAY).toISOString() }, // Premium, active → no job_alert
      { user_id: 12, current_plan_id: 1, current_plan_expiry: new Date(now - DAY).toISOString() }, // Basic, EXPIRED
      { user_id: 13, current_plan_id: null, current_plan_expiry: null },                            // Free
    ];
    const map = await candidatePlanFlagMap(mockAdmin({ profile: null }), candidates as any, "job_alert");
    expect(map.get(10)).toBe(true);
    expect(map.get(11)).toBe(false);
    expect(map.get(12)).toBe(false);
    expect(map.get(13)).toBe(false);
  });
});
