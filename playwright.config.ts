import { defineConfig } from "@playwright/test";
const port = Number(process.env.PLAYWRIGHT_PORT ?? 3248),
  storePort = port + 1;
export default defineConfig({
  testDir: "./tests",
  testIgnore: ["**/unit/**", "**/*.integration.ts"],
  workers: 2,
  timeout: 60000,
  use: {
    baseURL: "http://127.0.0.1:" + port,
    channel: process.env.PLAYWRIGHT_CHANNEL,
    colorScheme: "light",
    trace: "retain-on-failure",
  },
  webServer: [
    {
      command: "node tests/fixtures/redis-rest.mjs " + storePort,
      url: "http://127.0.0.1:" + storePort,
      reuseExistingServer: !process.env.CI,
    },
    {
      command:
        "node node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port " +
        port,
      url: "http://127.0.0.1:" + port,
      reuseExistingServer: !process.env.CI,
      timeout: 90000,
      env: {
        LIVE_AI_ENABLED: "false",
        FREE_TIER_VERIFIED: "false",
        GOOGLE_GENERATIVE_AI_API_KEY: "",
        UPSTASH_REDIS_REST_URL: "http://127.0.0.1:" + storePort,
        UPSTASH_REDIS_REST_TOKEN: "local-browser-tests",
        RATE_LIMIT_SECRET: "local-test-only-secret-for-browser-suite",
      },
    },
  ],
});
