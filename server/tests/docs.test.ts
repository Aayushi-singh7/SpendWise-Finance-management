import app from "../src/app";
import request from "supertest";
test("public documentation", async () => {
  const { body } = await request(app).get("/api/v1/openapi.json").expect(200);
  expect(body.paths["/transactions"].post.parameters[1].name).toBe(
    "Idempotency-Key",
  );
  expect(body.paths["/admin"].get.security).toEqual([{ bearer: [] }]);
  await request(app).get("/api/v1/docs/").expect(200);
});
