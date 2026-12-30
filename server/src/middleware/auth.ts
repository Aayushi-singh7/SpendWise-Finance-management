import type { RequestHandler } from "express";
export function createAuthGuard(
  authenticate: typeof import("../services/auth").authenticate,
): RequestHandler {
  return async (req, res, next) => {
    Object.assign(
      res.locals,
      await authenticate(
        req.get("Authorization")?.replace(/^Bearer /, "") || "",
      ),
    );
    next();
  };
}
