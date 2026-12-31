import { defineConfig } from "@playwright/test";
import base from "./playwright.config";
import { ports } from "./tests/support/stack-info";

/** The booking system from end to end. Needs Docker and Postgres. Run `npm run build` first. */
export default defineConfig({
  ...base,
  testDir: "tests/bookings",
  fullyParallel: false,
  workers: 1,
  timeout: 60_000,
  use: { ...base.use, baseURL: `http://localhost:${ports.site}` },
  webServer: { command: "node --disable-warning=ExperimentalWarning tests/support/stack.ts", url: `http://localhost:${ports.site}`, timeout: 120_000, reuseExistingServer: false, gracefulShutdown: { signal: "SIGTERM", timeout: 10_000 } },
});
