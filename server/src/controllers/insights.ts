import { Router } from "express";
import { dismiss } from "../validators/insights";
export function createInsightsRouter(
  service: Pick<
    typeof import("../services/insights"),
    "listInsights" | "dismissAlert"
  >,
) {
  const insights = Router();
  insights.post("/dismiss", async (req, res) => {
    await service.dismissAlert(res.locals.owner, dismiss.parse(req.body).key);
    res.json({ ok: true });
  });
  insights.get("/insights", async (_req, res) => {
    res.json(
      await service.listInsights(res.locals.owner, res.locals.user.dismissed),
    );
  });
  return insights;
}
