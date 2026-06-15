import { describe, it, expect, vi } from "vitest";
import { ZodError, ZodIssueCode } from "zod";
import { HttpError, errorHandler } from "../error";

function mockRes() {
  const res: any = {};
  res.status = vi.fn().mockReturnValue(res);
  res.json = vi.fn().mockReturnValue(res);
  return res;
}

const req: any = {};
const next: any = vi.fn();

describe("HttpError", () => {
  it("sets status and message", () => {
    const err = new HttpError(404, "not_found");
    expect(err.status).toBe(404);
    expect(err.message).toBe("not_found");
  });

  it("stores optional meta", () => {
    const err = new HttpError(402, "insufficient_credits", { required: 5 });
    expect(err.meta).toEqual({ required: 5 });
  });

  it("is an instance of Error", () => {
    expect(new HttpError(500, "oops")).toBeInstanceOf(Error);
  });
});

describe("errorHandler", () => {
  it("returns 400 with validation_error for ZodError", () => {
    const zodErr = new ZodError([
      { code: ZodIssueCode.invalid_type, expected: "string", received: "number", path: ["name"], message: "Expected string" },
    ]);
    const res = mockRes();
    errorHandler(zodErr, req, res, next);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ error: "validation_error" }));
  });

  it("returns the HttpError status and message", () => {
    const err = new HttpError(403, "forbidden");
    const res = mockRes();
    errorHandler(err, req, res, next);
    expect(res.status).toHaveBeenCalledWith(403);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ error: "forbidden" }));
  });

  it("includes meta in HttpError response", () => {
    const err = new HttpError(402, "insufficient_balance", { action: "number_unlock" });
    const res = mockRes();
    errorHandler(err, req, res, next);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ meta: { action: "number_unlock" } }));
  });

  it("returns 500 for unexpected errors", () => {
    const err = new Error("something broke");
    const res = mockRes();
    errorHandler(err, req, res, next);
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ error: "internal_error" }));
  });
});
