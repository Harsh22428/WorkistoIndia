import { describe, expect, it } from "vitest";
import { analyzeResumeText, computeProfileScore } from "../scoring";

describe("computeProfileScore", () => {
  it("returns 0 for empty input", () => {
    expect(computeProfileScore({})).toBe(0);
  });

  it("awards each section its point value", () => {
    expect(
      computeProfileScore({
        dob: "1995-03-15",
        gender: "male",
        current_location: "Gurugram",
        highest_qualification: "B.Tech",
        candidate_type: "experienced",
        work_experiences: [{ company_name: "Acme" }],
        experience_category_ids: [41],
        skills: ["a", "b", "c"],
        resume_id: 1,
        expected_salary: 500000,
        photo_url: "user/1/photo.jpg",
      }),
    ).toBe(100);
  });

  it("does not give skill points for fewer than 3 skills", () => {
    expect(computeProfileScore({ skills: ["a", "b"] })).toBe(0);
  });

  it("does not give experience points for 'experienced' with no work history", () => {
    expect(computeProfileScore({ candidate_type: "experienced", work_experiences: [] })).toBe(0);
  });

  it("caps at 100", () => {
    const s = computeProfileScore({
      dob: "1995-03-15",
      gender: "male",
      current_location: "Mumbai",
      highest_qualification: "PhD",
      candidate_type: "fresher",
      skills: new Array(20).fill("x"),
      resume_id: 9,
      expected_salary: 9_999_999,
      photo_url: "user/1/photo.jpg",
      experience_category_ids: [1, 2, 3],
      preferred_category_ids: [4, 5],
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
