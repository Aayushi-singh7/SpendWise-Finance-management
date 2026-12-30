import request from "supertest";
import app from "../src/app";
test("unauthorized", async () => {
  await request(app).get("/api/v1/auth/sessions").expect(401);
});
test("registration rejects privileged fields", async () => {
  await request(app)
    .post("/api/v1/auth/register")
    .set("X-SpendWise", "1")
    .send({
      name: "A",
      email: "a@example.org",
      password: "example-only",
      role: "ADMIN",
    })
    .expect(400);
});
