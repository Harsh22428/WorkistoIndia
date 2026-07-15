import { describe, expect, it } from "vitest";
import { computeMatch } from "../matching";

const baseJob = {
  skills_required: ["react", "typescript", "node"],
  experience_required: 3,
  location: "Bengaluru",
  salary_min: 1000000,
  salary_max: 1500000,
};

describe("computeMatch", () => {
  it("gives a perfect score for full-match candidate", () => {
    const r = computeMatch(
      {
        skills: ["React", "TypeScript", "Node"],
        experience_years: 5,
        preferred_location: "Bengaluru",
        expected_salary: 1200000,
        profile_score: 100,
      },
      baseJob,
    );
    expect(r.skill).toBe(40);
    expect(r.experience).toBe(25);
    expect(r.location).toBe(20);
    expect(r.salary).toBe(10);
    expect(r.profile).toBe(5);
    expect(r.total).toBe(100);
  });

  it("awards partial skill credit proportionally", () => {
    const r = computeMatch(
      { skills: ["react"], experience_years: 0, profile_score: 0 },
      baseJob,
    );
    // 1/3 of 40 = 13.33, rounds to 13
    expect(r.skill).toBe(13);
    expect(r.experience).toBe(0);
    expect(r.location).toBe(0);
    expect(r.salary).toBe(0);
    expect(r.profile).toBe(0);
  });

  it("gives 0 experience points when under-qualified", () => {
    const r = computeMatch(
      { skills: [], experience_years: 1, profile_score: 0 },
      baseJob,
    );
    expect(r.experience).toBe(0);
  });

  it("matches location case-insensitively and trims whitespace", () => {
    const r = computeMatch(
      { skills: [], experience_years: 0, preferred_location: "  bengaluru  ", profile_score: 0 },
      baseJob,
    );
    expect(r.location).toBe(20);
  });

  it("excludes salary points when expected is outside band", () => {
    const r = computeMatch(
      { skills: [], experience_years: 0, expected_salary: 2000000, profile_score: 0 },
      baseJob,
    );
    expect(r.salary).toBe(0);
  });

  it("handles empty job skills without divide-by-zero", () => {
    const r = computeMatch(
      { skills: ["react"], experience_years: 5, profile_score: 50 },
      { ...baseJob, skills_required: [] },
    );
    expect(r.skill).toBe(0);
    expect(r.total).toBeLessThanOrEqual(100);
  });

  describe("preferred_locations (wizard step 6)", () => {
    const noLocationCandidate = { skills: [], experience_years: 0, profile_score: 0 };

    it("awards 20 when a preferred city equals the job's structured city", () => {
      const r = computeMatch(
        { ...noLocationCandidate, preferred_locations: [{ state: "Karnataka", city: "bengaluru" }] },
        { ...baseJob, location: "Somewhere far away", city: "Bengaluru", state: "Karnataka" },
      );
      expect(r.location).toBe(20);
    });

    it("awards 10 when only the state matches", () => {
      const r = computeMatch(
        { ...noLocationCandidate, preferred_locations: [{ state: "Karnataka", city: "Mysuru" }] },
        { ...baseJob, location: "Somewhere far away", city: "Bengaluru", state: "Karnataka" },
      );
      expect(r.location).toBe(10);
    });

    it("awards 0 when neither city nor state matches", () => {
      const r = computeMatch(
        { ...noLocationCandidate, preferred_locations: [{ state: "Goa", city: "Panaji" }] },
        { ...baseJob, city: "Bengaluru", state: "Karnataka" },
      );
      expect(r.location).toBe(0);
    });

    it("matches any of the candidate's preferred locations, not just the first", () => {
      const r = computeMatch(
        {
          ...noLocationCandidate,
          preferred_locations: [
            { state: "Goa", city: "Panaji" },
            { state: "Maharashtra", city: "Pune" },
            { state: "Karnataka", city: "Bengaluru" },
          ],
        },
        { ...baseJob, city: "Bengaluru", state: "Karnataka" },
      );
      expect(r.location).toBe(20);
    });

    it("falls back to comma-segment equality for jobs without structured city/state", () => {
      const r = computeMatch(
        { ...noLocationCandidate, preferred_locations: [{ state: "Karnataka", city: "Bengaluru" }] },
        { ...baseJob, location: "Electronic City, Bengaluru, Karnataka" },
      );
      expect(r.location).toBe(20);
    });

    it("does not substring-match a city inside a longer segment", () => {
      const r = computeMatch(
        { ...noLocationCandidate, preferred_locations: [{ state: "Uttar Pradesh", city: "Agra" }] },
        { ...baseJob, location: "Agra Road, Jaipur, Rajasthan" },
      );
      expect(r.location).toBe(0);
    });

    it("skips malformed entries missing city or state", () => {
      const r = computeMatch(
        { ...noLocationCandidate, preferred_locations: [{ state: "Karnataka" }, { state: "Karnataka", city: "Bengaluru" }] },
        { ...baseJob, city: "Bengaluru", state: "Karnataka" },
      );
      expect(r.location).toBe(20);
    });

    it("keeps legacy exact-match behavior when preferred_locations is empty", () => {
      const r = computeMatch(
        { ...noLocationCandidate, preferred_location: "Bengaluru", preferred_locations: [] },
        baseJob,
      );
      expect(r.location).toBe(20);
    });
  });
});
