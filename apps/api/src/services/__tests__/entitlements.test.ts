import { describe, it, expect } from "vitest";
import { planHasFeature, maskContact } from "../entitlements";

describe("planHasFeature", () => {
  it("returns false when plan is null", () => {
    expect(planHasFeature(null, "advanced_search")).toBe(false);
  });

  it("returns false when feature_flags is null", () => {
    expect(planHasFeature({ id: 1, feature_flags: null }, "advanced_search")).toBe(false);
  });

  it("returns false when flag is absent from feature_flags", () => {
    expect(planHasFeature({ id: 1, feature_flags: { bulk_export: true } }, "advanced_search")).toBe(false);
  });

  it("returns false when flag is explicitly false", () => {
    expect(planHasFeature({ id: 1, feature_flags: { advanced_search: false } }, "advanced_search")).toBe(false);
  });

  it("returns true when flag is explicitly true", () => {
    expect(planHasFeature({ id: 1, feature_flags: { advanced_search: true } }, "advanced_search")).toBe(true);
  });

  it("returns false when flag value is truthy but not boolean true", () => {
    expect(planHasFeature({ id: 1, feature_flags: { advanced_search: 1 } }, "advanced_search")).toBe(false);
  });
});

describe("maskContact", () => {
  it("returns null for null input", () => {
    expect(maskContact(null)).toBeNull();
  });

  it("returns null for undefined input", () => {
    expect(maskContact(undefined)).toBeNull();
  });

  it("masks email — keeps first 2 chars of local-part, dots out the rest", () => {
    const result = maskContact("john@example.com");
    expect(result).toMatch(/^jo•+@example\.com$/);
  });

  it("masks short email local-part with minimum 3 dots", () => {
    const result = maskContact("ab@x.io");
    expect(result).toMatch(/^ab•{3,}@x\.io$/);
  });

  it("masks phone — keeps last 3 digits", () => {
    const result = maskContact("+919876543210");
    expect(result).toMatch(/•+210$/);
  });

  it("masked phone has minimum 4 bullet chars", () => {
    const result = maskContact("+919876543210");
    const bullets = (result?.match(/•/g) ?? []).length;
    expect(bullets).toBeGreaterThanOrEqual(4);
  });

  it("never reveals more than the last 3 digits of a phone number", () => {
    const result = maskContact("9999999999");
    expect(result).not.toContain("999999");
    expect(result).toMatch(/•+999$/);
  });
});
