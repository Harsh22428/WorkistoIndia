import { describe, it, expect } from "vitest";
import { maskEmail, maskPhone, maskUser } from "../superadminMask";

describe("maskEmail", () => {
  it("masks the local part, keeps domain", () => {
    expect(maskEmail("vaibhav@vaatun.com")).toBe("va*****@vaatun.com");
  });
  it("handles short local parts", () => {
    expect(maskEmail("ab@x.com")).toBe("ab*@x.com");
  });
  it("returns *** for malformed", () => {
    expect(maskEmail("notanemail")).toBe("***");
  });
  it("passes through null", () => {
    expect(maskEmail(null)).toBeNull();
  });
});

describe("maskPhone", () => {
  it("keeps last 3 digits", () => {
    expect(maskPhone("+919876543210")).toBe("**********210");
  });
  it("passes through null", () => {
    expect(maskPhone(null)).toBeNull();
  });
});

describe("maskUser", () => {
  const u = { id: 1, email: "vaibhav@vaatun.com", mobile: "+919876543210", name: "V" };
  it("masks when reveal is false", () => {
    const m = maskUser(u, false);
    expect(m.email).toBe("va*****@vaatun.com");
    expect(m.mobile).toBe("**********210");
    expect(m.name).toBe("V");
  });
  it("passes through untouched when reveal is true", () => {
    expect(maskUser(u, true)).toEqual(u);
  });
});
