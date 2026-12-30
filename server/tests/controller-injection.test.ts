import express from "express";
import request from "supertest";
import { createSuggestRouter } from "../src/controllers/suggest";

test("controller passes the authenticated owner and validated input to the injected service", async () => {
  const suggestCategory = jest.fn().mockResolvedValue({
    category: null,
    reason: "Keyword match",
  });
  const app = express();
  app.use(express.json(), (_req, res, next) => {
    res.locals.owner = "test-owner";
    next();
  });
  app.use(createSuggestRouter(suggestCategory));

  await request(app)
    .post("/suggest")
    .send({ merchant: "Cafe", description: "Lunch" })
    .expect(200, { category: null, reason: "Keyword match" });
  expect(suggestCategory).toHaveBeenCalledWith("test-owner", "Cafe", "Lunch");
});
