import { describe, expect, it } from "vitest";
import { analyzeResumeText, computeProfileScore } from "../scoring";

describe("computeProfileScore", () => {
  it("returns 0 for empty input", () => {
    expect(computeProfileScore({})).toBe(0);
  });

  it("awards each section its point value", () => {
    expect(
      computeProfileScore({
        skills: ["a", "b", "c"],
        experience_years: 2,
        education: "B.Tech",
        resume_id: 1,
        expected_salary: 500000,
        preferred_location: "Pune",
      }),
    ).toBe(100);
  });

  it("does not give skill points for fewer than 3 skills", () => {
    expect(computeProfileScore({ skills: ["a", "b"] })).toBe(0);
  });

  it("caps at 100", () => {
    const s = computeProfileScore({
      skills: new Array(20).fill("x"),
      experience_years: 30,
      education: "PhD",
      resume_id: 9,
      expected_salary: 9_999_999,
      preferred_location: "Mumbai",
    });
    expect(s).toBe(100);
  });
});

describe("analyzeResumeText", () => {
  const goodResume = `
    Jane Doe
    Summary: Experienced engineer with strong communication, leadership, and teamwork skills.
    Skills:
    • Python • SQL • Data
    • Management • Design
    • Analysis • Strategy
    Experience
    Acme Corp — Engineer (2018–2023)
    Built customer-facing project for operations team.
    Education
    B.Tech, 2018.
  `;

  it("scores a well-structured resume highly", () => {
    const r = analyzeResumeText(goodResume);
    expect(r.score).toBeGreaterThan(60);
    expect(r.factors.summary_section).toBe(15);
    expect(r.factors.skills_section).toBeGreaterThan(0);
  });

  it("penalises a bare resume", () => {
    const r = analyzeResumeText("just some text");
    expect(r.score).toBeLessThan(30);
    expect(r.suggestions.length).toBeGreaterThan(0);
  });

  it("reports missing keywords", () => {
    const r = analyzeResumeText("Short resume with communication only.");
    expect(r.missing_keywords.length).toBeGreaterThan(0);
    expect(r.missing_keywords).not.toContain("communication");
  });

  it("score never exceeds 100", () => {
    const r = analyzeResumeText(goodResume + " ".repeat(100) + goodResume);
    expect(r.score).toBeLessThanOrEqual(100);
  });
});
