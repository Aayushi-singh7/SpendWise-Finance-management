import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
test("isolated replica set integration suite", () => {
  execFileSync(
    process.execPath,
    ["--import", "tsx", "--test", resolve(__dirname, "integration.ts")],
    { stdio: "inherit", timeout: 115000 },
  );
});
