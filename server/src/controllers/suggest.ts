import { Router } from "express";
import { hints } from "../validators/suggest";
export function createSuggestRouter(
  suggestCategory: typeof import("../services/suggest").suggestCategory,
) {
  const suggest = Router();
  suggest.post("/suggest", async (req, res) => {
    const { merchant, description } = hints.parse(req.body);
    res.json(await suggestCategory(res.locals.owner, merchant, description));
  });
  return suggest;
}
