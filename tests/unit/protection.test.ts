import { afterEach, describe, expect, it, vi } from "vitest";
import { clientKey, enforceOrigin, reserve } from "@/lib/security/operations";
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
    for (const op of ["parse", "analysis", "letter"] as const)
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
});
