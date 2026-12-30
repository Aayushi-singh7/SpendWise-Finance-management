const { MongoMemoryReplSet } = require("mongodb-memory-server-core");
process.env.NODE_ENV = "test";
process.env.ORIGIN = "http://127.0.0.1:4197";
process.env.JWT_SECRET = require("node:crypto").randomBytes(48).toString("hex");
const app = require("../server/dist/app").default;
const { connect } = require("../server/dist/config/database");
async function serve() {
  const db = await MongoMemoryReplSet.create({
    binary: { downloadDir: require("node:path").resolve(".cache/mongo") },
    replSet: { count: 1 },
  });
  await connect(db.getUri("browser"));
  app.use(require("express").static("client/dist"));
  app.get("/{*path}", (_, res) =>
    res.sendFile(require("node:path").resolve("client/dist/index.html")),
  );
  app.listen(4197, "127.0.0.1");
}
serve();
