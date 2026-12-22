import { defineConfig, devices } from "@playwright/test";
import { config as loadEnv } from "dotenv";

loadEnv({ path: ".env.local" });

if (!process.env.E2E_DATABASE_URL) {
  throw new Error("E2E_DATABASE_URL is not set. E2E tests need their own database.");
}

const PORT = 3100;
const baseURL = `http://localhost:${PORT}`;

export default defineConfig({
  testDir: "./e2e",
  // All tests share one database, so they run one at a time.
  fullyParallel: false,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  // No retries: a flaky test should be visible, not hidden.
  retries: 0,
  reporter: "list",
  timeout: 60_000,
  // The test database is in a remote region; the 5s default is too tight for
  // multi-query transactions. The overall test timeout still catches real hangs.
  expect: { timeout: 15_000 },
  use: {
    baseURL,
    trace: "retain-on-failure",
  },
  projects: [
    { name: "setup", testMatch: /global\.setup\.ts/ },
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
      dependencies: ["setup"],
    },
  ],
  webServer: {
    command: `npm run dev -- --port ${PORT}`,
    url: baseURL,
    timeout: 120_000,
    // A server that is already running may point at the wrong database.
    reuseExistingServer: false,
    env: {
      DATABASE_URL: process.env.E2E_DATABASE_URL,
      BETTER_AUTH_URL: baseURL,
      // Test runs never send real emails.
      RESEND_API_KEY: "",
    },
  },
});
