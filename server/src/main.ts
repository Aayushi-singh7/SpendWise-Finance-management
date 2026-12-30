import "dotenv/config";
import mongoose from "mongoose";
import app, { log } from "./app";
import { connect } from "./config/database";
async function start() {
  if (!process.env.MONGO_URI || (process.env.JWT_SECRET?.length || 0) < 32)
    throw Error();
  if (
    process.env.NODE_ENV === "production" &&
    !process.env.ORIGIN?.startsWith("https://")
  )
    throw Error();
  await connect(process.env.MONGO_URI);
  const server = app.listen(Number(process.env.PORT || 4000), () =>
    log.info("API ready"),
  );
  const { runDue } = await import("./jobs/recurring.js");
  const tick = () => runDue().catch(() => log.error("Schedule retry pending"));
  void tick();
  const timer = setInterval(tick, 60000);
  const stop = () => {
    clearInterval(timer);
    server.close(() => {
      void mongoose.disconnect();
    });
  };
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);
}
start().catch(() => {
  log.error("Startup failed. Check database, environment and indexes.");
  process.exit(1);
});
