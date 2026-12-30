import { Router } from "express";
import { today } from "../utils/dates";
import { month } from "../services/analytics";
import { range } from "../validators/ledger";
export function createAnalyticsRouter(
  summary: typeof import("../services/analytics").summary,
) {
  const analytics = Router();
  analytics.get("/dashboard", async (req, res) => {
    const { from = month() + "-01", to = today() } = range.parse(req.query);
    res.json(await summary(res.locals.owner, from, to));
  });

  return analytics;
}
