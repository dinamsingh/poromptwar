import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "tests/browser",
  timeout: 60000,
  use: {
    baseURL: process.env.TEST_URL || "http://localhost:3000",
    headless: true,
    launchOptions: { args: ["--no-sandbox"] },
    screenshot: "only-on-failure",
  },
  reporter: [["list"], ["html", { open: "never" }]],
});
