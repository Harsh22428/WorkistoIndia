import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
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
app.use(morgan("tiny"));

app.get("/health", (_req, res) => res.json({ ok: true, service: "workisto-api" }));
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
