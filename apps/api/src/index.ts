import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import rateLimit from "express-rate-limit";
import { errorHandler } from "./middleware/error";
import { captureMiddleware } from "./middleware/capture";
import { startCron } from "./jobs";
import routes from "./routes";

const app = express();
// Trust the deployment's reverse proxy so req.ip is the real client, not the
// load balancer. Required for the activity-log IP capture + anomaly clustering.
// TRUST_PROXY: number of proxy hops (e.g. "1" behind one LB), or "true"/CSV of
// trusted IPs. Set per your deploy topology; default 1 (single proxy).
app.set("trust proxy", process.env.TRUST_PROXY ?? 1);
app.use(helmet());
app.use(cors({ origin: (process.env.CORS_ALLOWED_ORIGINS ?? "http://localhost:3000").split(",") , credentials: true }));
app.use(
  express.json({
    limit: "10mb",
    // Preserve raw body so HMAC-signed internal webhooks can verify the exact bytes.
    verify: (req: any, _res, buf) => {
      req.rawBody = buf;
    },
  }),
);
morgan.token("safe-url", (req) => {
  const url = req.url ?? "";
  return url.startsWith("/api/jobs?") ? "/api/jobs" : url;
});
app.use(morgan(":method :safe-url :status :res[content-length] - :response-time ms"));

app.get("/health", (_req, res) => res.json({ ok: true, service: "workisto-api" }));

// Rate limiting on the abuse-prone surfaces. Auth only counts FAILED attempts
// (skipSuccessfulRequests) so a busy cyber-café / Jan Seva Kendra sharing one
// IP isn't blocked by legitimate logins, while credential-stuffing is throttled.
// Payments are capped per IP, but the Razorpay server-to-server webhook is
// exempt so we never drop a real payment confirmation.
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 50,
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  message: { error: "too_many_requests" },
});
const paymentLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => req.originalUrl.includes("/payment/webhook"),
  message: { error: "too_many_requests" },
});
// OTP sends count EVERY request (not just failures) so an attacker rotating
// phone numbers / emails from one IP can't pump SMS/WhatsApp/email cost.
const otpSendLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, max: 10,
  standardHeaders: true, legacyHeaders: false,
  message: { error: "otp_rate_limited" },
});
// Public, unauthenticated write surface (lead capture) — throttle spam/flood.
const publicWriteLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, max: 20,
  standardHeaders: true, legacyHeaders: false,
  message: { error: "too_many_requests" },
});
// Public read/search (job listing + detail) — cheap-DoS guard.
const publicReadLimiter = rateLimit({
  windowMs: 60 * 1000, max: 90,
  standardHeaders: true, legacyHeaders: false,
  message: { error: "too_many_requests" },
});
app.use(["/api/auth/send-otp", "/api/auth/send-email-otp"], otpSendLimiter);
app.use("/api/auth", authLimiter);
app.use("/api/payment", paymentLimiter);
app.use("/api/leads", publicWriteLimiter);
app.use("/api/jobs", publicReadLimiter);
// Global activity capture: registers a res 'finish' listener per request, runs
// after each sub-router's authJwt sets req.user. Mounted before routes so the
// listener is attached, but it only acts post-response. See middleware/capture.ts.
app.use("/api", captureMiddleware, routes);
app.use(errorHandler);

const port = Number(process.env.API_PORT ?? 4000);
app.listen(port, () => {
  console.log(`API listening on :${port}`);
  // Cron is opt-in via RUN_CRON=1 so multi-replica deployments don't fire
  // duplicate notifications. Set on exactly one worker.
  if (process.env.NODE_ENV !== "test" && process.env.RUN_CRON === "1") {
    startCron();
  } else if (process.env.NODE_ENV !== "test") {
    console.log("[cron] disabled (set RUN_CRON=1 to enable)");
  }
});
