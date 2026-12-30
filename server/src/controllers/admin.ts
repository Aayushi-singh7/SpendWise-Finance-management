import { Router } from "express";
import { id, fault } from "../validators/common";
import { activation, paging } from "../validators/admin";
export function createAdminRouter(
  service: Pick<
    typeof import("../services/admin"),
    "getAdminStats" | "setAccountActive"
  >,
) {
  const admin = Router();
  admin.use("/admin", (_req, res, next) => {
    if (res.locals.user.role !== "ADMIN")
      throw fault(403, "Administrator access required");
    next();
  });
  admin.get("/admin", async (req, res) => {
    res.json(await service.getAdminStats(paging.parse(req.query).page));
  });
  admin.put("/admin/:id", async (req, res) => {
    await service.setAccountActive(
      res.locals.owner,
      id.parse(req.params.id),
      activation.parse(req.body).active,
    );
    res.json({ ok: true });
  });
  return admin;
}
