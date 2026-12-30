import express, { Router, RequestHandler, ErrorRequestHandler } from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import { randomUUID } from "node:crypto";
import mongoose from "mongoose";
import pino from "pino";
import { ZodError } from "zod";
import { createAdminRouter } from "./controllers/admin";
import { createReportsRouter } from "./controllers/reports";
import { createWellnessRouter } from "./controllers/wellness";
import { createInsightsRouter } from "./controllers/insights";
import { createSuggestRouter } from "./controllers/suggest";
import { createPlanningRouter } from "./controllers/planning";
import { createAnalyticsRouter } from "./controllers/analytics";
import { createLedgerRouter } from "./controllers/ledger";
import * as adminService from "./services/admin";
import * as reportsService from "./services/reports";
import * as insightsService from "./services/insights";
import * as planningService from "./services/planning";
import * as ledgerService from "./services/ledger";
import { summary } from "./services/analytics";
import { suggestCategory } from "./services/suggest";
import { getWellness } from "./services/wellness";
import * as authService from "./services/auth";
import { createAuthRouter } from "./controllers/auth";
import { createAuthGuard } from "./middleware/auth";
import { docs } from "./controllers/docs";
import { rateLimit } from "express-rate-limit";
import { fault } from "./utils/errors";
const guard = createAuthGuard(authService.authenticate);
export const log = pino({ enabled: process.env.NODE_ENV !== "test" });
const app = express(),
  api = Router();
const origin = process.env.ORIGIN || "http://localhost:5173";
if (process.env.NODE_ENV === "production") app.set("trust proxy", 1);
app.use(
  helmet(),
  cors({ origin, credentials: true, exposedHeaders: ["X-Request-Id"] }),
  (req, res, next) => {
    const id = randomUUID();
    res.setHeader("X-Request-Id", id);
    res.setHeader("Cache-Control", "no-store");
    res.on("finish", () =>
      log.info({
        id,
        method: req.method,
        status: res.statusCode,
        route: req.route?.path,
      }),
    );
    if (
      !["GET", "HEAD"].includes(req.method) &&
      (req.get("X-SpendWise") !== "1" ||
        (req.get("Origin") && req.get("Origin") !== origin))
    )
      return res
        .status(403)
        .json({ error: "Origin or request header rejected" });
    next();
  },
  express.json({ limit: "1mb" }),
  cookieParser(),
);
app.use("/api/v1", api);
api.get("/health", (_req, res) => {
  res.json({ ok: true });
});
api.get("/ready", (_req, res) => {
  const ok = mongoose.connection.readyState === 1;
  res.status(ok ? 200 : 503).json({ ok });
});
api.use(docs);
api.use("/auth", createAuthRouter(authService, guard));
api.use(guard);
api.use(
  rateLimit({
    limit: 240,
    windowMs: 60000,
    keyGenerator: (_req, res) => res.locals.owner,
    message: { error: "Too many requests" },
  }),
);
api.use(
  ["/export", "/import"],
  rateLimit({
    limit: 10,
    windowMs: 60000,
    keyGenerator: (_req, res) => res.locals.owner,
    message: { error: "Slow down report requests" },
  }),
);
api.use(createAdminRouter(adminService));
api.use(createReportsRouter(reportsService));
api.use(createWellnessRouter(getWellness));
api.use(createInsightsRouter(insightsService));
api.use(createSuggestRouter(suggestCategory));
api.use(createPlanningRouter(planningService));
api.use(createAnalyticsRouter(summary));
api.use(createLedgerRouter(ledgerService));
const missing: RequestHandler = () => {
  throw fault(404, "Not found");
};
api.use(missing);
const errors: ErrorRequestHandler = (err, _req, res, _next) => {
  const validation = err instanceof ZodError;
  const status = validation
    ? 400
    : err.code === 11000
      ? 409
      : err.status || 500;
  if (status >= 500) log.error({ id: res.get("X-Request-Id"), kind: err.name });
  res.status(status).json({
    error: validation
      ? err.issues[0].path.join(".") + " " + err.issues[0].message
      : err.public
        ? err.message
        : status === 409
          ? "Already exists"
          : status < 500
            ? "Invalid request"
            : "Server error",
  });
};
app.use(errors);
export default app;
