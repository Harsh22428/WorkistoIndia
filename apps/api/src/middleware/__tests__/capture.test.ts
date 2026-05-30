import { describe, it, expect } from "vitest";
import { isDenylisted, firstNumericParam } from "../capture";

describe("isDenylisted", () => {
  it("denylists /api/auth and /api/payment", () => {
    expect(isDenylisted("/api/auth/login")).toBe(true);
    expect(isDenylisted("/api/payment/verify")).toBe(true);
    expect(isDenylisted("/api/payment/webhook")).toBe(true);
  });
  it("allows everything else", () => {
    expect(isDenylisted("/api/employer/jobs")).toBe(false);
    expect(isDenylisted("/api/partner/register-candidate")).toBe(false);
  });
});

describe("firstNumericParam", () => {
  it("returns the first integer-valued param", () => {
    expect(firstNumericParam({ id: "42" })).toBe(42);
    expect(firstNumericParam({ slug: "abc", id: "7" })).toBe(7);
  });
  it("ignores non-integer params", () => {
    expect(firstNumericParam({ slug: "abc" })).toBeNull();
    expect(firstNumericParam({ id: "1.5" })).toBeNull();
    expect(firstNumericParam({})).toBeNull();
  });
});
