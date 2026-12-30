import { defineConfig } from "@playwright/test";
import { existsSync } from "node:fs";

// The cloud workspace ships its own browser. Elsewhere Playwright uses the one it installed.
const local = "/opt/pw-browsers/chromium";

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  workers: 3,
  timeout: 30_000,
  use: {
    baseURL: "http://localhost:3222",
    locale: "en-GB",
    launchOptions: existsSync(local) ? { executablePath: local } : {},
  },
  webServer: { command: "npx next start -p 3222", url: "http://localhost:3222", reuseExistingServer: false },
});
