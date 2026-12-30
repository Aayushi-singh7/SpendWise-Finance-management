const { MongoMemoryReplSet } = require("mongodb-memory-server-core");
const { resolve } = require("node:path");
const { randomBytes } = require("node:crypto");
async function start() {
  const db = await MongoMemoryReplSet.create({
    binary: { downloadDir: resolve(".cache/mongo") },
    replSet: { count: 1 },
  });
  process.env.JWT_SECRET = randomBytes(48).toString("hex");
  process.env.ORIGIN = "http://127.0.0.1:4200";
  const { connect } = require("./server/dist/config/database");
  const app = require("./server/dist/app").default;
  await connect(db.getUri("spendwise_local"));
  if (process.env.DEMO_PASSWORD)
    await require("./server/dist/seed").seed(process.env.DEMO_PASSWORD);
  const timer = setInterval(
    () =>
      require("./server/dist/jobs/recurring")
        .runDue()
        .catch(() => console.error("Job failed")),
    60000,
  );
  app.use(require("express").static("client/dist"));
  app.get("/{*path}", (_, res) =>
    res.sendFile(resolve("client/dist/index.html")),
  );
  const server = app.listen(4200, "127.0.0.1", () =>
    console.info("Temporary database · http://127.0.0.1:4200"),
  );
  process.once("SIGINT", async () => {
    clearInterval(timer);
    server.close();
    await require("mongoose").disconnect();
    await db.stop();
  });
}
start().catch((err) => {
  console.error(err.name, err.code);
  console.error("Local startup failed");
  process.exit(1);
});
