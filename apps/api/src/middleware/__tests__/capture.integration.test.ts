import { describe, it, expect, vi, beforeAll, afterAll } from "vitest";
import express from "express";
import type { Server } from "node:http";

// Mock the DB layer so capture's fire-and-forget insert is observable without
// a live Supabase. Each insert call is recorded.
const inserts: any[] = [];
vi.mock("../../lib/supabase", () => ({
  supabaseAdmin: () => ({
    from: () => ({
      insert: async (row: any) => { inserts.push(row); return { error: null }; },
    }),
  }),
}));

import { captureMiddleware } from "../capture";

let server: Server;
let base = "";

beforeAll(async () => {
  const app = express();
  app.set("trust proxy", true);
  // Mirror index.ts: parse JSON and preserve the raw bytes for HMAC routes.
  app.use(express.json({ verify: (req: any, _res, buf) => { req.rawBody = buf; } }));
  app.use(captureMiddleware);

  // Fake per-router auth: sets req.user when x-test-user header is present.
  app.use((req: any, _res, next) => {
    const id = req.header("x-test-user");
    if (id) req.user = { id: Number(id), role: "employer", email: "e@x.com" };
    next();
  });

  // A normal mutation route.
  app.post("/api/employer/jobs/:id", (req: any, res) => res.json({ ok: true, body: req.body }));
  // An HMAC-style route that depends on the exact raw bytes being intact.
  app.post("/api/internal/hook", (req: any, res) =>
    res.json({ raw: req.rawBody?.toString() ?? null, parsed: req.body }));
  // A denylisted payment route (body must never be persisted).
  app.post("/api/payment/webhook", (req: any, res) =>
    res.json({ raw: req.rawBody?.toString() ?? null }));
  // A read.
  app.get("/api/employer/jobs", (_req, res) => res.json({ ok: true }));

  await new Promise<void>((resolve) => {
    server = app.listen(0, () => {
      const addr = server.address();
      base = `http://127.0.0.1:${typeof addr === "object" && addr ? addr.port : 0}`;
      resolve();
    });
  });
});

afterAll(() => new Promise<void>((resolve) => server.close(() => resolve())));

async function flush() { await new Promise((r) => setTimeout(r, 30)); } // let res 'finish' fire

describe("capture middleware transparency (CRITICAL regression)", () => {
  it("does not alter the response body of a normal route", async () => {
    inserts.length = 0;
    const res = await fetch(`${base}/api/employer/jobs/42`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-test-user": "7" },
      body: JSON.stringify({ title: "Dev" }),
    });
    const json = await res.json();
    expect(json).toEqual({ ok: true, body: { title: "Dev" } });
    await flush();
    expect(inserts).toHaveLength(1);
    expect(inserts[0]).toMatchObject({ actor_id: 7, action: "http.POST", target_id: 42 });
  });

  it("leaves rawBody intact for HMAC routes (does not consume the stream)", async () => {
    inserts.length = 0;
    const payload = JSON.stringify({ event: "payment.captured", id: "pay_1" });
    const res = await fetch(`${base}/api/internal/hook`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-test-user": "7" },
      body: payload,
    });
    const json = await res.json();
    // Raw bytes preserved exactly → HMAC verification would still pass.
    expect(json.raw).toBe(payload);
    expect(json.parsed).toEqual({ event: "payment.captured", id: "pay_1" });
    await flush();
    expect(inserts).toHaveLength(1); // captured, raw untouched
  });

  it("never persists a body for denylisted /payment routes (meta is null)", async () => {
    inserts.length = 0;
    const payload = JSON.stringify({ razorpay_payment_id: "pay_secret", signature: "sig" });
    const res = await fetch(`${base}/api/payment/webhook`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-test-user": "7" },
      body: payload,
    });
    const json = await res.json();
    expect(json.raw).toBe(payload); // raw intact for HMAC
    await flush();
    expect(inserts).toHaveLength(1);
    expect(inserts[0].meta).toBeNull(); // sensitive body never stored
    expect(inserts[0].target_id).toBeNull();
  });

  it("skips capture for unauthenticated requests", async () => {
    inserts.length = 0;
    await fetch(`${base}/api/employer/jobs/42`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ title: "x" }),
    });
    await flush();
    expect(inserts).toHaveLength(0);
  });

  it("skips capture for read (GET) requests", async () => {
    inserts.length = 0;
    await fetch(`${base}/api/employer/jobs`, { headers: { "x-test-user": "7" } });
    await flush();
    expect(inserts).toHaveLength(0);
  });
});
