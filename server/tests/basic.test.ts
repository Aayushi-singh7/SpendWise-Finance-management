import app from "../src/app";
import request from "supertest";
test("health", async () => {
  await request(app).get("/api/v1/health").expect(200);
});
