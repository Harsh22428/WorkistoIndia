import { describe, it, expect } from "vitest";
import { JobSchema, JobUpdateSchema, RemoteJobSchema } from "../index";

const remote = { region: "India-wide", schedule: "Fixed shift", equipment: "Laptop and broadband", provider: "Company provides equipment", tracking: "Daily report", training: "No training", visits: "No office visits" };
const job = { job_title: "Sales associate", job_description: "Help customers make informed decisions.", salary_min: 15000, salary_max: 22000, skills_required: ["Sales"], location: "Lucknow", job_type: "full_time" };

describe("work from home requirements", () => {
  it("accepts traditional listings and complete remote postings", () => {
    expect(JobSchema.safeParse(job).success).toBe(true);
    expect(JobSchema.safeParse({ ...job, work_mode: "wfh", remote_details: remote }).success).toBe(true);
  });
  it("requires remote answers when posting or switching work mode", () => {
    expect(JobSchema.safeParse({ ...job, work_mode: "wfh" }).success).toBe(false);
    expect(JobUpdateSchema.safeParse({ work_mode: "wfh" }).success).toBe(false);
    expect(JobUpdateSchema.safeParse({ job_title: "Revised title" }).success).toBe(true);
    expect(JobUpdateSchema.safeParse({ work_mode: "onsite", remote_details: remote }).success).toBe(false);
  });
  it("requires details about training and office attendance only when selected", () => {
    const conditional = { ...remote, training: "Free training", visits: "Office visits required" };
    expect(RemoteJobSchema.safeParse(conditional).success).toBe(false);
    expect(RemoteJobSchema.safeParse({ ...conditional, training_days: 3, visit_frequency: "Monthly" }).success).toBe(true);
    expect(RemoteJobSchema.safeParse({ ...remote, equipment: "  " }).success).toBe(false);
  });
});
