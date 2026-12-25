import { createRequire } from "node:module";
import supportedModels from "../src/lib/ai/supported-models.json" with { type: "json" };

const require = createRequire(import.meta.url);
const nextRequire = createRequire(require.resolve("next/package.json"));
nextRequire("@next/env").loadEnvConfig(process.cwd(), false);

const issues = [];
const env = process.env;
for (const key of ["LIVE_AI_ENABLED", "FREE_TIER_VERIFIED"]) {
  if (env[key] !== "true")
    issues.push(key + " must be true for live processing.");
}
for (const key of [
  "UPSTASH_REDIS_REST_TOKEN",
  "GOOGLE_GENERATIVE_AI_API_KEY",
]) {
  if (!env[key]?.trim()) issues.push(key + " is missing.");
}
if (!supportedModels.includes(env.GEMINI_MODEL?.trim()))
  issues.push("GEMINI_MODEL must be a supported model.");
if (env.GEMINI_MODEL_ROUTING_ENABLED === "true") {
  const allowlist = (env.GEMINI_FREE_TIER_ALLOWLIST ?? "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);
  if (!allowlist.length)
    issues.push(
      "GEMINI_FREE_TIER_ALLOWLIST is required when routing is enabled.",
    );
  if (allowlist.some((model) => !supportedModels.includes(model)))
    issues.push("GEMINI_FREE_TIER_ALLOWLIST contains an unsupported model.");
}
if ((env.RATE_LIMIT_SECRET?.trim().length ?? 0) < 32)
  issues.push("RATE_LIMIT_SECRET must contain at least 32 characters.");
for (const key of ["SITE_URL", "UPSTASH_REDIS_REST_URL"]) {
  const url = URL.parse(env[key] ?? "");
  if (
    url?.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    url.pathname !== "/"
  )
    issues.push(key + " must be an HTTPS origin.");
}
for (const [key, max] of Object.entries({
  DAILY_AI_REQUEST_LIMIT: 1000,
  DAILY_PDF_LIMIT: 1000,
  AI_HOURLY_LIMIT: 200,
  PDF_HOURLY_LIMIT: 200,
  COOLDOWN_TTL_SECONDS: 3600,
  AI_BODY_LIMIT_BYTES: 65536,
  ANALYSIS_OUTPUT_TOKENS: 8192,
  LETTER_OUTPUT_TOKENS: 1800,
  TAILOR_OUTPUT_TOKENS: 8192,
})) {
  if (!env[key] && key === "DAILY_AI_REQUEST_LIMIT") {
    issues.push(key + " is required.");
    continue;
  }
  if (!env[key]) continue;
  const value = Number(env[key]);
  if (!Number.isSafeInteger(value) || value < 1 || value > max)
    issues.push(key + " must be an integer between 1 and " + max + ".");
}
if (issues.length) {
  for (const issue of issues) console.error(issue);
  process.exitCode = 1;
} else {
  console.log(
    "Production settings passed local validation. Verify service access with a hosted smoke test.",
  );
}
