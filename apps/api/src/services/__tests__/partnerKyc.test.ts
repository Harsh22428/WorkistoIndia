import { describe, it, expect } from "vitest";
import { missingKycFields, redactKycPhotos, partnerKycTable, PARTNER_WRITABLE } from "../partnerKyc";

describe("missingKycFields", () => {
  const fullArc = {
    center_name: "Sharma Jan Seva Kendra",
    address: "12 Main Rd, Lucknow, UP 226001",
    aadhar_number: "123456789012",
    aadhar_front_photo: "data:image/jpeg;base64,AAA",
    aadhar_back_photo: "data:image/jpeg;base64,BACK",
    pan_number: "APIPV9014L",
    pan_photo: "data:image/jpeg;base64,BBB",
    business_reg_photo: "data:image/jpeg;base64,CCC",
  };

  it("reports nothing missing for a complete ARC profile", () => {
    expect(missingKycFields("registration_partner", fullArc)).toEqual([]);
  });

  it("treats a partner with no profile row as missing everything", () => {
    // The stranded-signup case: account exists, arc_profiles row never written.
    expect(missingKycFields("registration_partner", null)).toEqual([
      "Centre name", "Centre address", "Aadhaar number", "Aadhaar photo",
      "PAN number", "PAN card photo", "Business registration document",
    ]);
  });

  it("names the one document that failed to store", () => {
    // Exactly what happened in production: every field written except the
    // business registration image.
    const { business_reg_photo, ...rest } = fullArc;
    expect(missingKycFields("registration_partner", rest)).toEqual(["Business registration document"]);
  });

  it("counts blank and whitespace-only strings as missing, not filled", () => {
    expect(missingKycFields("registration_partner", { ...fullArc, address: "   ", pan_photo: "" }))
      .toEqual(["Centre address", "PAN card photo"]);
  });

  it("does not require ARC-only documents from a BD partner", () => {
    const bd = {
      area_of_operation: "Lucknow",
      aadhar_number: "123456789012",
      aadhar_front_photo: "data:image/jpeg;base64,AAA",
    aadhar_back_photo: "data:image/jpeg;base64,BACK",
      pan_number: "APIPV9014L",
      pan_photo: "data:image/jpeg;base64,BBB",
    };
    expect(missingKycFields("bd_partner", bd)).toEqual([]);
  });

  it("accepts a front image alone — the back side is optional", () => {
    // A single photo of the whole card goes in the front slot, so requiring a
    // second file would reject a perfectly valid submission.
    const { aadhar_back_photo, ...frontOnly } = fullArc;
    expect(missingKycFields("registration_partner", frontOnly)).toEqual([]);
    expect(missingKycFields("registration_partner", { ...frontOnly, aadhar_back_photo: "" })).toEqual([]);
  });

  it("still needs an Aadhaar image when only the back was uploaded", () => {
    const { aadhar_front_photo, ...backOnly } = fullArc;
    expect(missingKycFields("registration_partner", backOnly)).toEqual(["Aadhaar photo"]);
  });

  it("does not re-open a partner who submitted the old single Aadhaar scan", () => {
    // Pre-0037 rows have `aadhar_photo` and no back image, which can't be
    // produced after the fact — they must not be dragged back into the queue.
    const { aadhar_front_photo, aadhar_back_photo, ...legacy } = fullArc;
    expect(missingKycFields("registration_partner", { ...legacy, aadhar_photo: "data:image/jpeg;base64,OLD" }))
      .toEqual([]);
    expect(missingKycFields("bd_partner", {
      area_of_operation: "Lucknow",
      aadhar_number: "123456789012",
      aadhar_photo: "data:image/jpeg;base64,OLD",
      pan_number: "APIPV9014L",
      pan_photo: "data:image/jpeg;base64,BBB",
    })).toEqual([]);
  });

  it("still requires an Aadhaar image when there is no legacy scan to fall back on", () => {
    const { aadhar_front_photo, aadhar_back_photo, ...noAadhaarImages } = fullArc;
    expect(missingKycFields("registration_partner", { ...noAadhaarImages, aadhar_photo: "   " }))
      .toEqual(["Aadhaar photo"]);
  });

  it("ignores optional fields", () => {
    // GST and bank details are optional — absent must not block completion.
    expect(missingKycFields("registration_partner", { ...fullArc, gst_number: null, center_reg_number: null })).toEqual([]);
  });
});

describe("redactKycPhotos", () => {
  it("replaces document blobs with has_* flags and keeps the rest", () => {
    const out = redactKycPhotos({
      center_name: "Kendra",
      aadhar_front_photo: "data:image/jpeg;base64,AAA",
    aadhar_back_photo: "data:image/jpeg;base64,BACK",
      pan_photo: null,
      business_reg_photo: "data:image/jpeg;base64,CCC",
    });
    expect(out).toEqual({
      center_name: "Kendra",
      has_aadhar_front_photo: true,
      has_aadhar_back_photo: true,
      has_pan_photo: false,
      has_business_reg_photo: true,
    });
  });

  it("passes through a missing profile", () => {
    expect(redactKycPhotos(null)).toBeNull();
  });
});

describe("partner write surface", () => {
  it("maps each role to its own table", () => {
    expect(partnerKycTable("registration_partner")).toBe("arc_profiles");
    expect(partnerKycTable("bd_partner")).toBe("bd_profiles");
  });

  it("never lets a partner write their own verification decision", () => {
    for (const role of ["registration_partner", "bd_partner"] as const) {
      for (const adminOnly of ["verification_status", "verified_by", "verified_at", "rejection_reason", "user_id", "id"]) {
        expect(PARTNER_WRITABLE[role]).not.toContain(adminOnly);
      }
    }
  });
});
