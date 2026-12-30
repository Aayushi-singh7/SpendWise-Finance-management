import { Router } from "express";
import type { RequestHandler, Response } from "express";
import { rateLimit } from "express-rate-limit";
import { registration, credentials, change } from "../validators/auth";
import { id } from "../validators/common";
export function createAuthRouter(
  service: Pick<
    typeof import("../services/auth"),
    | "register"
    | "login"
    | "renew"
    | "logout"
    | "listSessions"
    | "revokeSession"
    | "changePassword"
    | "refreshDuration"
  >,
  guard: RequestHandler,
) {
  const auth = Router();
  const limiter = rateLimit({
    windowMs: 900000,
    limit: 20,
    message: { error: "Try again in 15 minutes" },
  });

  const prod = process.env.NODE_ENV === "production";
  const cookie = {
    path: "/api/v1/auth",
    httpOnly: true,
    secure: prod,
    sameSite: "lax" as const,
  };

  function sendSession(
    res: Response,
    session: Awaited<ReturnType<typeof service.login>>,
  ) {
    res.cookie("refresh", session.refreshToken, {
      ...cookie,
      maxAge: service.refreshDuration,
    });
    res.json(session.body);
  }
  auth.post("/register", limiter, async (req, res) => {
    await service.register(registration.parse(req.body));
    res.status(201).json({ ok: true });
  });
  auth.post("/login", limiter, async (req, res) => {
    sendSession(
      res,
      await service.login(credentials.parse(req.body), req.get("user-agent")),
    );
  });
  auth.post("/refresh", async (req, res) => {
    sendSession(res, await service.renew(req.cookies.refresh));
  });
  auth.use(guard);
  auth.post("/logout", async (_req, res) => {
    await service.logout(res.locals.owner, res.locals.sid);
    res.clearCookie("refresh", cookie).json({ ok: true });
  });
  auth.get("/sessions", async (_req, res) => {
    res.json(
      await service.listSessions(res.locals.owner, res.locals.user.epoch),
    );
  });
  auth.delete("/sessions/:id", async (req, res) => {
    await service.revokeSession(res.locals.owner, id.parse(req.params.id));
    res.json({ ok: true });
  });
  auth.post("/password", limiter, async (req, res) => {
    await service.changePassword(res.locals.owner, change.parse(req.body));
    res.clearCookie("refresh", cookie).json({ ok: true });
  });
  return auth;
}
