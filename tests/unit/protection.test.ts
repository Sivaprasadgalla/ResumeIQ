import { afterEach, describe, expect, it, vi } from "vitest";
import {
  clientKey,
  enforceOrigin,
  MODEL_RESERVE,
  REFUND,
  RELEASE,
  reserve,
  RESERVE,
} from "@/lib/security/operations";
import { handleAnalysisPost } from "@/lib/ai/handler";
import { readCooldown, writeCooldown } from "@/lib/security/cooldown";
import { Redis } from "@upstash/redis";
const req = new Request("https://resumeiq.example/api/v1/analysis");
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});
describe("production request protection", () => {
  it("rejects foreign origins and ignores untrusted forwarding headers", () => {
    expect(() =>
      enforceOrigin(
        new Request(req, { headers: { origin: "https://other.example" } }),
      ),
    ).toThrow();
    expect(() => enforceOrigin(req)).not.toThrow();
    const sent = new Request(req, {
      headers: {
        "x-vercel-forwarded-for": "192.0.2.1",
        "x-forwarded-for": "192.0.2.2",
      },
    });
    expect(clientKey(sent, "local", false)).toBe(
      clientKey(req, "local", false),
    );
    expect(clientKey(sent, "local", true)).not.toBe(
      clientKey(req, "local", true),
    );
  });
  it("blocks expensive public operations without Redis", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "");
    for (const op of ["parse", "analysis", "letter", "tailor"] as const)
      await expect(reserve(req, op)).rejects.toMatchObject({ status: 503 });
  });
  it("handles Redis failure and invalid replies before model use", async () => {
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "fixture");
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "https://redis.example");
    vi.stubEnv("RATE_LIMIT_SECRET", "x".repeat(32));
    vi.stubEnv("DAILY_AI_REQUEST_LIMIT", "3");
    vi.stubGlobal(
      "fetch",
      vi.fn().mockRejectedValue(new Error("private detail")),
    );
    await expect(reserve(req, "analysis")).rejects.toMatchObject({
      status: 503,
      code: "provider_unavailable",
    });
  });
  it("validates and expires isolated operational metadata", async () => {
    const redis = new Redis({
      url: "https://redis.example",
      token: "fixture",
      enableAutoPipelining: false,
      retry: false,
    });
    const get = vi.spyOn(redis, "get"),
      del = vi.spyOn(redis, "del").mockResolvedValue(1);
    const now = Date.now();
    get.mockResolvedValueOnce({ until: now + 10000 });
    expect(await readCooldown(redis, "a", now)).toBe(10);
    get.mockResolvedValueOnce({ letter: "unexpected" });
    expect(await readCooldown(redis, "b", now)).toBe(0);
    get.mockResolvedValueOnce({ until: now - 10 });
    expect(await readCooldown(redis, "a", now)).toBe(0);
    expect(del).toHaveBeenCalledTimes(2);
    const set = vi.spyOn(redis, "set").mockResolvedValue("OK");
    await writeCooldown(redis, "a", now + 60000, 5);
    expect(set).toHaveBeenCalledWith("a", { until: now + 60000 }, { ex: 5 });
  });
  it("charges the caller once when the first model is full", async () => {
    for (const [name, value] of Object.entries({
      UPSTASH_REDIS_REST_TOKEN: "fixture",
      UPSTASH_REDIS_REST_URL: "https://redis.example",
      RATE_LIMIT_SECRET: "x".repeat(32),
      DAILY_AI_REQUEST_LIMIT: "3",
      GOOGLE_GENERATIVE_AI_API_KEY: "fixture",
      GEMINI_MODEL: "gemini-3.1-flash-lite",
      GEMINI_FREE_TIER_ALLOWLIST: "gemini-3.1-flash-lite,gemini-3.5-flash-lite",
    }))
      vi.stubEnv(name, value);
    const calls: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
        const target = url instanceof Request ? url.url : String(url);
        if (!target.startsWith("https://redis.example")) {
          calls.push("provider");
          return Response.json({ error: { message: "down" } }, { status: 503 });
        }
        const [command, script] = JSON.parse(String(init?.body)) as string[];
        if (command.toLowerCase() === "get")
          return Response.json({ result: null });
        const known: Record<string, [string, unknown]> = {
          [RESERVE]: ["reserve", [0, 0]],
          [MODEL_RESERVE]: [
            "model",
            calls.includes("model") ? [0, 0] : [2, 60],
          ],
          [REFUND]: ["refund", 1],
          [RELEASE]: ["release", 1],
        };
        const [label, result] = known[script] ?? ["client-limit", [1, 200]];
        calls.push(label);
        return Response.json({ result });
      }),
    );
    const response = await handleAnalysisPost(
      new Request(req, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          resumeText: "TypeScript engineer",
          jobDescription: "TypeScript engineer",
          consent: true,
        }),
      }),
      { liveEnabled: true },
    );
    await response.text();
    expect(calls).toEqual([
      "client-limit",
      "client-limit",
      "reserve",
      "model",
      "refund",
      "reserve",
      "model",
      "provider",
      "release",
    ]);
  });
});
