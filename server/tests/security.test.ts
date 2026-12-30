import app from "../src/app";
import request from "supertest";
test("reject cross-site and missing csrf header", async () => {
  await request(app).post("/api/v1/auth/refresh").expect(403);
  await request(app)
    .post("/api/v1/auth/refresh")
    .set("X-SpendWise", "1")
    .set("Origin", "https://example.org")
    .expect(403);
  await request(app)
    .get("/api/v1/health")
    .expect("X-Content-Type-Options", "nosniff")
    .expect("Cache-Control", "no-store");
});
