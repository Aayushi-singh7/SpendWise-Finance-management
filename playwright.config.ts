import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "e2e",
  workers: 1,
  timeout: 45000,
  use: {
    baseURL: "http://127.0.0.1:4197",
    channel: process.platform === "win32" ? "msedge" : undefined,
  },
  webServer: {
    command: "node e2e/serve.cjs",
    url: "http://127.0.0.1:4197/api/v1/ready",
    timeout: 180000,
  },
});
