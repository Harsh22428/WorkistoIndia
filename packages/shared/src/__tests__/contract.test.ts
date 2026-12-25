import { describe, expect, it } from "vitest";
import { JobSchema } from "../schemas";

const terms = { months: 1, start_date: "2027-01-15", extension: "performance", benefits: "PF and leave" };
const job = { job_title: "Driver", job_description: "Deliver goods within the city.", location: "Jaipur", skills_required: ["Driving"], job_type: "contract", salary_min: 500, salary_max: 750, salary_period: "daily", contract_terms: terms };

describe("contract publishing", () => {
  it.each([1, 12])("accepts %i months", months => {
    expect(JobSchema.safeParse({ ...job, contract_terms: { ...terms, months } }).success).toBe(true);
  });
  it.each([0, 13, 1.5])("rejects %i months", months => {
    expect(JobSchema.safeParse({ ...job, contract_terms: { ...terms, months } }).success).toBe(false);
  });
  it.each([{ contract_terms: null }, { salary_period: "yearly" }, { salary_min: 0 }, { salary_max: 499 }, { job_type: "full_time" }])("rejects invalid contract data", patch => {
    expect(JobSchema.safeParse({ ...job, ...patch }).success).toBe(false);
  });
});
