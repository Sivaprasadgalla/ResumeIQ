import { createHmac, randomUUID } from "node:crypto";
import { readCooldown, writeCooldown } from "./cooldown";
import { LETTER_PROMPT_VERSION } from "@/schemas/letter";
import { TAILOR_PROMPT_VERSION } from "@/schemas/tailored-resume";
import { isIP } from "node:net";
import { getRedis } from "@/lib/redis";
import { Ratelimit } from "@upstash/ratelimit";
import { z } from "zod";
import { AnalysisError } from "@/lib/ai/errors";
import { PROMPT_VERSION, SCORING_VERSION } from "@/schemas/analysis";
import { modelKey, type ModelQuota } from "@/lib/ai/models";

export type Operation = "parse" | "analysis" | "letter" | "tailor";
export class GuardError extends AnalysisError {
  constructor(
    status: number,
    code:
      | "rate_limited"
      | "quota_exceeded"
      | "provider_unavailable"
      | "invalid_request",
    message: string,
    public retryAfter = 0,
    public scope: "global" | "model" = "global",
  ) {
    super(status, code, message, status !== 403);
  }
}
export function enforceOrigin(request: Request) {
  const origin = request.headers.get("origin");
  const expected = new URL(process.env.SITE_URL || request.url);
  // Next can construct its internal URL using localhost when bound to 127.0.0.1.
  const local = new Set(["localhost", "127.0.0.1", "[::1]"]);
  const allowed = new Set([expected.origin]);
  if (!process.env.VERCEL && local.has(expected.hostname)) {
    for (const hostname of local) {
      const url = new URL(expected);
      url.hostname = hostname;
      allowed.add(url.origin);
    }
  }
  if (
    request.headers.get("sec-fetch-site") === "cross-site" ||
    (origin !== null && !allowed.has(origin))
  )
    throw new GuardError(
      403,
      "invalid_request",
      "Use the ResumeIQ workspace to submit this request.",
    );
}
/** Rounds up so nobody retries too early. */
export function retryMessage(seconds: number) {
  const minutes = Math.ceil(seconds / 60);
  if (minutes <= 1) return "Try again in about a minute.";
  if (minutes <= 90) return `Try again in about ${minutes} minutes.`;
  return `Try again in about ${Math.ceil(minutes / 60)} hours.`;
}
function unavailable() {
  return new GuardError(
    503,
    "provider_unavailable",
    "Request protection is unavailable. Try again later.",
    60,
  );
}
function intSetting(name: string, defaultValue: number, max: number) {
  const raw = process.env[name];
  if (raw === undefined || raw === "") return defaultValue;
  const n = Number(raw);
  if (!Number.isSafeInteger(n) || n < 1 || n > max) throw unavailable();
  return n;
}
export function clientKey(request: Request, secret: string, vercel: boolean) {
  const address = vercel
    ? request.headers.get("x-vercel-forwarded-for")?.trim()
    : "";
  const identity = address && isIP(address) ? address : "shared";
  return createHmac("sha256", secret).update(identity).digest("hex");
}
// One atomic reservation. Charge the rolling budget before provider work, including failures.
// The lease expires if a function dies. Only the lease owner can release it.
export const RESERVE = `
local now=tonumber(ARGV[1])
local lease=tonumber(ARGV[2])
local day=86400000
redis.call('zremrangebyscore',KEYS[1],'-inf',now-day)
redis.call('zremrangebyscore',KEYS[2],'-inf',now)
if redis.call('exists',KEYS[3])==1 then return {1,math.max(1,redis.call('pttl',KEYS[3]))} end
if redis.call('zcard',KEYS[2])>=tonumber(ARGV[3]) then return {1,lease} end
if redis.call('zcard',KEYS[1])>=tonumber(ARGV[4]) then
 local oldest=redis.call('zrange',KEYS[1],0,0,'WITHSCORES')
 return {2,math.max(1,tonumber(oldest[2])+day-now)}
end
redis.call('zadd',KEYS[1],now,ARGV[5])
redis.call('pexpire',KEYS[1],day)
redis.call('zadd',KEYS[2],now+lease,ARGV[5])
redis.call('pexpire',KEYS[2],lease)
redis.call('psetex',KEYS[3],lease,ARGV[5])
return {0,0}`;
export const RELEASE = `redis.call('zrem',KEYS[1],ARGV[1]); if redis.call('get',KEYS[2])==ARGV[1] then return redis.call('del',KEYS[2]) end return 0`;
// A model refusal happens before provider work, so return the shared budget entry too.
export const REFUND = `redis.call('zrem',KEYS[3],ARGV[1]); ${RELEASE}`;
// Fixed windows: set each expiry once so steady traffic cannot keep extending it.
export const MODEL_RESERVE = `
local function wait(key) return math.max(1,redis.call('ttl',key)) end
local function window(key,seconds) if redis.call('ttl',key)<0 then redis.call('expire',key,seconds) end end
local day=tonumber(redis.call('get',KEYS[1]) or '0')
local minute=tonumber(redis.call('get',KEYS[2]) or '0')
local tokens=tonumber(redis.call('get',KEYS[3]) or '0')
local daily=tonumber(ARGV[1])
local rpm=tonumber(ARGV[2])
local tpm=tonumber(ARGV[3])
local estimate=tonumber(ARGV[4])
if day>=daily then return {2,wait(KEYS[1])} end
if minute>=rpm then return {1,wait(KEYS[2])} end
if tokens+estimate>tpm then return {3,wait(KEYS[3])} end
redis.call('incr',KEYS[1]); window(KEYS[1],86400)
redis.call('incr',KEYS[2]); window(KEYS[2],60)
redis.call('incrby',KEYS[3],estimate); window(KEYS[3],60)
return {0,0}`;
export function retryHeaders(error: unknown) {
  return error instanceof GuardError && error.retryAfter > 0
    ? { "Retry-After": String(error.retryAfter) }
    : undefined;
}
export async function reserve(
  request: Request,
  op: Operation,
  payload = "",
  modelId?: string,
  modelQuota?: ModelQuota,
  skipClientLimits = false,
) {
  const redis = getRedis();
  const secret = process.env.RATE_LIMIT_SECRET;
  if (!redis || !secret || secret.length < 32) {
    if (
      op === "parse" &&
      process.env.NODE_ENV === "development" &&
      !process.env.VERCEL &&
      process.env.LOCAL_PDF_ENABLED === "true"
    )
      return async () => {};
    throw unavailable();
  }
  const id = clientKey(request, secret, process.env.VERCEL === "1");
  const group = op === "parse" ? "pdf" : "ai",
    prefix = "resumeiq:v1:";
  const daily =
    op === "parse"
      ? intSetting("DAILY_PDF_LIMIT", 100, 1000)
      : intSetting("DAILY_AI_REQUEST_LIMIT", 0, 1000);
  if (daily === 0) throw unavailable();
  const hourly = intSetting(
    op === "parse" ? "PDF_HOURLY_LIMIT" : "AI_HOURLY_LIMIT",
    op === "parse" ? 12 : 3,
    200,
  );
  const inFlight = prefix + group + ":active";
  const version = [
    process.env.GEMINI_MODEL,
    op === "letter"
      ? LETTER_PROMPT_VERSION
      : op === "tailor"
        ? TAILOR_PROMPT_VERSION
        : PROMPT_VERSION,
    SCORING_VERSION,
    1,
    op,
  ].join("|");
  const digest = createHmac("sha256", secret)
    .update(id + "|" + version + "|" + payload)
    .digest("hex");
  const lock = prefix + "lock:" + digest,
    owner = randomUUID();
  try {
    const cooldown =
      prefix +
      "cooldown:" +
      op +
      ":" +
      createHmac("sha256", secret)
        .update(id + version)
        .digest("hex");
    if (!skipClientLimits) {
      const wait = await readCooldown(redis, cooldown, Date.now());
      if (wait)
        throw new GuardError(
          429,
          "rate_limited",
          "Request limit reached. " + retryMessage(wait),
          wait,
        );
      for (const [period, limit] of [
        ["1 m", op === "parse" ? 6 : 2],
        ["1 h", hourly],
      ] as const) {
        const limiter = new Ratelimit({
          redis,
          prefix: prefix + op + ":" + period,
          limiter: Ratelimit.fixedWindow(limit, period),
          analytics: false,
          ephemeralCache: false,
          timeout: 3000,
        });
        const result = await limiter.limit(id);
        if (result.reason === "timeout") throw unavailable();
        if (!result.success) {
          await writeCooldown(
            redis,
            cooldown,
            result.reset,
            intSetting("COOLDOWN_TTL_SECONDS", 300, 3600),
          );
          const seconds = Math.max(
            1,
            Math.ceil((result.reset - Date.now()) / 1000),
          );
          throw new GuardError(
            429,
            "rate_limited",
            "Request limit reached. " + retryMessage(seconds),
            seconds,
          );
        }
      }
    }
    const lease = op === "parse" ? 35000 : 105000;
    const result = z
      .tuple([
        z.union([z.literal(0), z.literal(1), z.literal(2)]),
        z.number().nonnegative(),
      ])
      .parse(
        await redis.eval(
          RESERVE,
          [prefix + group + ":daily", inFlight, lock],
          [Date.now(), lease, op === "parse" ? 3 : 2, daily, owner],
        ),
      );
    if (result[0])
      throw new GuardError(
        429,
        result[0] === 2 ? "quota_exceeded" : "rate_limited",
        result[0] === 2
          ? "Daily request budget reached. " + retryMessage(result[1] / 1000)
          : "Another request is processing. Wait before retrying.",
        Math.ceil(result[1] / 1000),
      );
    if (modelId && modelQuota) {
      const utilization = Math.min(1, Math.max(0.1, modelQuota.utilization));
      const modelDaily = Math.max(
        1,
        Math.floor(modelQuota.requestsPerDay * utilization),
      );
      const modelMinute = Math.max(
        1,
        Math.floor(modelQuota.requestsPerMinute * utilization),
      );
      const modelTokens = Math.max(
        1,
        Math.floor(modelQuota.tokensPerMinute * utilization),
      );
      const outputEstimate = op === "analysis" || op === "tailor" ? 8192 : 1800;
      const estimate = Math.max(
        1,
        Math.ceil(payload.length / 4) + outputEstimate,
      );
      const key = prefix + "model:" + modelKey(modelId);
      const modelResult = z
        .tuple([
          z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]),
          z.number().nonnegative(),
        ])
        .parse(
          await redis.eval(
            MODEL_RESERVE,
            [key + ":day", key + ":minute", key + ":tokens"],
            [modelDaily, modelMinute, modelTokens, estimate],
          ),
        );
      if (modelResult[0]) {
        await redis.eval(
          REFUND,
          [inFlight, lock, prefix + group + ":daily"],
          [owner],
        );
        throw new GuardError(
          429,
          modelResult[0] === 2 ? "quota_exceeded" : "rate_limited",
          modelResult[0] === 3
            ? "The selected processing capacity is temporarily full. Try again shortly."
            : "The selected processing capacity is temporarily unavailable.",
          modelResult[1],
          "model",
        );
      }
    }
    return async () => {
      try {
        await redis.eval(RELEASE, [inFlight, lock], [owner]);
      } catch {
        /* An abandoned lease expires automatically. */
      }
    };
  } catch (error) {
    if (error instanceof GuardError) throw error;
    throw unavailable();
  }
}
export function logOperation(
  op: Operation,
  start: number,
  status: number,
  code?: string,
  counts?: Record<string, number>,
) {
  console.info(
    JSON.stringify({
      requestId: randomUUID(),
      operation: op,
      status,
      durationMs: Date.now() - start,
      code,
      ...counts,
    }),
  );
}
