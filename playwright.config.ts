import { defineConfig } from "@playwright/test";
const port = 3248;
export default defineConfig({
  testDir: "./tests",
  workers: 2,
  timeout: 60000,
  use: {
    baseURL: `http://127.0.0.1:${port}`,
    channel: process.env.PLAYWRIGHT_CHANNEL,
    colorScheme: "light",
    trace: "retain-on-failure",
  },
  webServer: {
    command: `pnpm start --hostname 127.0.0.1 --port ${port}`,
    url: `http://127.0.0.1:${port}`,
    reuseExistingServer: !process.env.CI,
    timeout: 90000,
  },
});
