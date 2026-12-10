import base from "./vitest.config.mjs";
const config = {
  ...base,
  test: { ...base.test, include: ["tests/redis-ledger.integration.ts"] },
};
export default config;
