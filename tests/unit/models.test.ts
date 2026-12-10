import { afterEach, describe, expect, it, vi } from "vitest";
import { getModelRegistry, maxModelAttempts, modelKey } from "@/lib/ai/models";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("quota-aware model registry", () => {
  it("keeps only the verified free-tier allowlist", () => {
    vi.stubEnv(
      "GEMINI_FREE_TIER_ALLOWLIST",
      "gemini-3.5-flash-lite,gemini-3.1-flash-lite",
    );
    const registry = getModelRegistry();
    expect(
      registry.filter((model) => model.enabled).map((model) => model.id),
    ).toEqual(["gemini-3.1-flash-lite", "gemini-3.5-flash-lite"]);
    expect(
      registry.every((model) => model.freeTier && model.structuredOutput),
    ).toBe(true);
  });

  it("supports single-model compatibility when routing is disabled", () => {
    vi.stubEnv("GEMINI_MODEL_ROUTING_ENABLED", "false");
    vi.stubEnv("GEMINI_MODEL", "gemini-3.5-flash-lite");
    expect(getModelRegistry().map((model) => model.id)).toEqual([
      "gemini-3.5-flash-lite",
    ]);
  });

  it("bounds fallback attempts and never exposes the model id in the quota key", () => {
    vi.stubEnv("GEMINI_MAX_MODEL_ATTEMPTS", "99");
    const key = modelKey("gemini-3.1-flash-lite");
    expect(maxModelAttempts()).toBe(3);
    expect(key).toMatch(/^[a-f0-9]{24}$/);
    expect(key).not.toContain("gemini");
  });
});
