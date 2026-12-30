import { test, before as beforeAll, after as afterAll } from "node:test";
import { expect } from "expect";
import { MongoMemoryReplSet } from "mongodb-memory-server-core";
import { resolve } from "node:path";
import { randomBytes } from "node:crypto";
import request from "supertest";
import ExcelJS from "exceljs";
import app from "../src/app";
import mongoose from "mongoose";
import { User, Entry, Rule, Audit } from "../src/models/models";
import { connect } from "../src/config/database";
import { today } from "../src/utils/dates";
import { runDue } from "../src/jobs/recurring";
const base = "/api/v1";
let db: MongoMemoryReplSet;
beforeAll(async () => {
  process.env.JWT_SECRET = randomBytes(48).toString("hex");
  db = await MongoMemoryReplSet.create({
    binary: { downloadDir: resolve(__dirname, "../../.cache/mongo") },
    replSet: { count: 1 },
  });
  await connect(db.getUri("isolated"));
});
afterAll(async () => {
  await mongoose.disconnect();
  await db?.stop();
});
const send = (path: string) =>
  request(app)
    .post(base + path)
    .set("X-SpendWise", "1");
async function account(name: string) {
  const body = {
    email: name + "@example.org",
    password: randomBytes(18).toString("hex"),
  };
  await send("/auth/register")
    .send({ ...body, name })
    .expect(201);
  const login = await send("/auth/login").send(body).expect(200);
  const headers = {
    "X-SpendWise": "1",
    Authorization: "Bearer " + login.body.token,
  };
  return {
    body,
    headers,
    login,
    owner: login.body.user.id,
    cookie: login.headers["set-cookie"][0].split(";")[0],
    get: (p: string) =>
      request(app)
        .get(base + p)
        .set(headers),
    post: (p: string) => send(p).set(headers),
    put: (p: string) =>
      request(app)
        .put(base + p)
        .set(headers),
    del: (p: string) =>
      request(app)
        .delete(base + p)
        .set(headers),
  };
}
test("rotation, replay revocation and invalid login", async () => {
  const a = await account("rotate");
  await send("/auth/login")
    .send({ ...a.body, password: "wrong-password" })
    .expect(401);
  const rotated = await send("/auth/refresh")
    .set("Cookie", a.cookie)
    .expect(200);
  await send("/auth/refresh").set("Cookie", a.cookie).expect(401);
  await send("/auth/refresh")
    .set("Cookie", rotated.headers["set-cookie"][0].split(";")[0])
    .expect(401);
  await a.get("/categories").expect(401);
});
test("owner isolation, idempotency, optimistic updates, totals, reports, admin and deletion", async () => {
  const a = await account("alpha"),
    b = await account("beta");
  const category = (await a.get("/categories")).body.find(
    (x: any) => x.name === "Food",
  )._id;
  const tx = {
    category,
    date: today(),
    amount: 5000,
    type: "expense",
    method: "Cash",
    merchant: "Private cafe",
  };
  const create = () =>
    a.post("/transactions").set("Idempotency-Key", "stable-key").send(tx);
  const results = await Promise.all([create(), create()]);
  expect(results.map((r) => r.status).sort()).toEqual([200, 201]);
  const item = results[0].body;
  const path = "/transactions/" + item._id;
  await b
    .post("/transactions")
    .set("Idempotency-Key", "different-key")
    .send(tx)
    .expect(400);
  await b.del(path).expect(404);
  await b
    .put(path)
    .send({ ...tx, version: 0 })
    .expect(409);
  expect((await b.get("/transactions")).body.total).toBe(0);
  const update = () => a.put(path).send({ ...tx, amount: 8001, version: 0 });
  expect(
    (await Promise.all([update(), update()])).map((r) => r.status).sort(),
  ).toEqual([200, 409]);
  const budget = { category, month: today().slice(0, 7), amount: 10000 };
  await a.post("/budgets").send(budget).expect(201);
  await a.post("/budgets").send(budget).expect(409);
  expect((await a.get("/budgets")).body[0]).toMatchObject({
    remaining: 1999,
    alert: 80,
  });
  const goal = (
    await a
      .post("/goals")
      .send({ name: "Travel", date: today(), amount: 50000 })
      .expect(201)
  ).body;
  await b
    .post("/goals/" + goal._id)
    .send({ amount: 100, version: 0 })
    .expect(409);
  await a
    .post("/goals/" + goal._id)
    .send({ amount: 100, version: 0 })
    .expect(200);
  expect((await a.get("/dashboard")).body).toMatchObject({
    balance: -8001,
    expense: 8001,
  });
  expect((await b.get("/export/csv")).text).not.toContain("Private cafe");
  await request(app)
    .get(base + "/export/xlsx")
    .expect(401);
  const buf = await a
    .get("/export/xlsx")
    .buffer(true)
    .parse((res, cb) => {
      const parts: Buffer[] = [];
      res.on("data", (x) => parts.push(Buffer.from(x)));
      res.on("end", () => cb(null, Buffer.concat(parts)));
    })
    .expect(200);
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buf.body);
  expect(workbook.getWorksheet("Summary")?.getCell("C2").value).toBe(80.01);
  expect(workbook.getWorksheet("Transactions")?.getCell("F2").value).toBe(
    "Private cafe",
  );
  const csv = (await a.get("/export/csv")).text;
  await a.post("/import").send({ csv }).expect(201);
  await a.post("/import").send({ csv }).expect(409);
  await a.get("/admin").expect(403);
  await User.updateOne({ _id: b.owner }, { role: "ADMIN" });
  const stats = await b.get("/admin").expect(200);
  expect(JSON.stringify(stats.body)).not.toContain("Private cafe");
  await a.del(path).expect(200);
  await b
    .put("/admin/" + a.owner)
    .send({ active: false })
    .expect(200);
  await a.get("/transactions").expect(401);
  expect(JSON.stringify(await Audit.find())).not.toContain("Private cafe");
});
test("parallel jobs catch up exactly once", async () => {
  const a = await account("scheduled");
  const category = (await a.get("/categories")).body.find(
    (x: any) => x.name === "Salary",
  )._id;
  await a
    .post("/rules")
    .send({
      category,
      date: "2024-01-31",
      type: "income",
      method: "UPI",
      amount: 20000,
      frequency: "monthly",
    })
    .expect(201);
  await Promise.all([runDue("2024-03-31"), runDue("2024-03-31")]);
  await runDue("2024-03-31");
  expect(await Entry.countDocuments({ owner: a.owner })).toBe(3);
  expect((await Rule.findOne({ owner: a.owner }))?.next).toBe("2024-04-30");
});

import { seed } from "../src/seed";
test("seed and session security", async () => {
  const password = randomBytes(18).toString("hex");
  await seed(password);
  const { body } = await send("/auth/login")
    .send({ email: "demo@example.org", password })
    .expect(200);
  const headers = { "X-SpendWise": "1", Authorization: "Bearer " + body.token };
  const profile = await request(app)
    .get(base + "/dashboard")
    .set(headers)
    .expect(200);
  expect(profile.body.balance).toBeGreaterThan(0);
  await send("/auth/password")
    .set(headers)
    .send({ current: password, password: randomBytes(16).toString("hex") })
    .expect(200);
  await request(app)
    .get(base + "/dashboard")
    .set(headers)
    .expect(401);
});
