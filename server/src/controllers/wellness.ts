import { Router } from "express";
export function createWellnessRouter(
  getWellness: typeof import("../services/wellness").getWellness,
) {
  const wellness = Router();
  wellness.get("/wellness", async (_req, res) => {
    res.json(await getWellness(res.locals.owner));
  });
  return wellness;
}
