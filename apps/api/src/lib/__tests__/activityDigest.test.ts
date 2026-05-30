import { describe, it, expect } from "vitest";
import { dayDigest } from "../activityDigest";

const rows = [
  { id: 1, actor_id: 5, actor_role: "candidate", action: "http.POST", target_type: "jobs", target_id: 9, status_code: 201, created_at: "2026-05-20T10:00:00Z" },
  { id: 2, actor_id: 6, actor_role: "employer", action: "http.PUT", target_type: "jobs", target_id: 9, status_code: 200, created_at: "2026-05-20T10:05:00Z" },
];

describe("dayDigest", () => {
  it("is deterministic over the same rows", () => {
    expect(dayDigest(rows)).toBe(dayDigest(rows));
  });
  it("changes when any field is altered (tamper detection)", () => {
    const tampered = [{ ...rows[0], status_code: 500 }, rows[1]];
    expect(dayDigest(tampered)).not.toBe(dayDigest(rows));
  });
  it("changes when a row is removed", () => {
    expect(dayDigest([rows[0]])).not.toBe(dayDigest(rows));
  });
  it("empty set hashes to a stable value", () => {
    expect(dayDigest([])).toBe(dayDigest([]));
  });
});
