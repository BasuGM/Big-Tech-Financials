import { defineConfig, devices } from "@playwright/test";

const port = process.env.FINANCIALS_PORT ?? "4173";
const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
const baseURL = `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: "e2e",
  fullyParallel: false,
  retries: 0,
  use: { baseURL, trace: "off" },
  webServer: {
    command: "python3 scripts/serve-export.py",
    url: `${baseURL}${basePath}/`,
    reuseExistingServer: !process.env.CI,
    timeout: 30_000,
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
