import { describe, expect, it } from "vitest";
import { publishedWalkInFilter } from "../jobPublication";

describe("published walk-in dates", () => {
  it("advances the end-date cutoff at midnight in India", () => {
    expect(publishedWalkInFilter(new Date("2026-11-22T18:29:59Z"))).toContain("walkin_end_date.gte.2026-11-22");
    expect(publishedWalkInFilter(new Date("2026-11-22T18:30:00Z"))).toContain("walkin_end_date.gte.2026-11-23");
  });
});
