import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./test",
  tsconfig: "./tsconfig.json",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  failOnFlakyTests: !!process.env.CI,
  workers: 1,
  reporter: "html",
  timeout: 300_000,
  expect: {
    timeout: 15_000,
  },
  use: {
    video: "retain-on-failure",
    baseURL: process.env.BASE_URL ?? "http://localhost:5173",
    trace: "on-first-retry",
    actionTimeout: 5_000,
    navigationTimeout: 15_000,
    launchOptions: {
      slowMo: Number(process.env.SLOW_MO ?? 0),
    },
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
});
