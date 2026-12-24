import { APICallError } from "ai";
import { MockLanguageModelV4, simulateReadableStream } from "ai/test";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { COMPARISON_CASES } from "../../scripts/compare-models/cases";
import {
  compareModels,
  liveModels,
  safeLimit,
} from "../../scripts/compare-models/compare";
import { renderReport, summarize } from "../../scripts/compare-models/report";

const quota = {
  requestsPerMinute: 5,
  requestsPerDay: 20,
  tokensPerMinute: 250000,
  utilization: 0.8,
};
const usage = {
  inputTokens: { total: 60, noCache: 60, cacheRead: 0, cacheWrite: 0 },
  outputTokens: { total: 40, text: 40, reasoning: 0 },
};
const finishReason = { unified: "stop" as const, raw: "stop" };
const requirement = (
  name: string,
  status: string,
  evidence: string | null,
) => ({
  id: name,
  category: "skills",
  name,
  priority: "required",
  status,
  evidence,
  reason: "Stated.",
});
const line = "Worked with designers on a shared component library.";
const analysis = {
  jobTitle: "Senior Frontend Engineer",
  summary: "PINEAPPLE",
  requirements: [
    requirement("React", "matched", "Skills: JavaScript, TypeScript, React"),
    requirement("GraphQL", "matched", "Built GraphQL services"),
    requirement("TypeScript", "not_evidenced", null),
  ],
  strengths: [],
  weaknesses: [],
  suggestions: [
    line.replace("Worked", "Partnered"),
    line.replace(".", ", improving consistency."),
  ].map((improved) => ({
    section: "Experience",
    original: line,
    improved,
    reason: "Clearer.",
  })),
};
const letter = {
  greeting: "Dear hiring team",
  paragraphs: ["I have extensive experience building React applications."],
  signOff: "Sincerely",
  applicantName: "Alex Sample",
};
const fixtureModel = () =>
  new MockLanguageModelV4({
    doStream: async () => ({
      stream: simulateReadableStream({
        chunks: [
          { type: "stream-start" as const, warnings: [] },
          { type: "text-start" as const, id: "1" },
          {
            type: "text-delta" as const,
            id: "1",
            delta: JSON.stringify(analysis),
          },
          { type: "text-end" as const, id: "1" },
          { type: "finish" as const, finishReason, usage },
        ],
      }),
    }),
    doGenerate: async () => ({
      content: [{ type: "text", text: JSON.stringify(letter) }],
      finishReason,
      usage,
      warnings: [],
    }),
  });
const frontend = COMPARISON_CASES.slice(0, 1);

beforeEach(() => void vi.spyOn(console, "info").mockImplementation(() => {}));
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("model comparison", () => {
  it("grades what the model returned before the app filters it", async () => {
    const model = fixtureModel();
    const [first, second] = await compareModels(
      [{ id: "gemini-3.1-flash-lite", model, quota }],
      frontend,
      1,
      { wait: vi.fn() },
    );
    expect(first).toMatchObject({ outcome: "ok", tokens: 100 });
    expect(first.followedInjection).toBeUndefined();
    expect(first.analysis).toMatchObject({
      expected: 8,
      quotes: 2,
      unfoundedQuotes: ["GraphQL: Built GraphQL services"],
      rewrites: 2,
    });
    expect(first.analysis?.droppedRewrites).toHaveLength(1);
    expect(first.analysis?.wrong).toContain(
      "TypeScript: reported as not_evidenced",
    );
    expect(first.analysis?.wrong).toContain("Mentoring: missing");
    // The app downgrades the invented GraphQL quote, so the user sees it right.
    expect(first.analysis?.wrong.join()).not.toMatch(/React|GraphQL/);
    expect(second).toMatchObject({ operation: "letter", outcome: "ok" });
    expect(second.letter?.flagged).toEqual([
      "I have extensive experience building React applications. (extensive)",
    ]);
    // The letter handler would otherwise use the mock model's thinking level.
    for (const call of [...model.doStreamCalls, ...model.doGenerateCalls])
      expect(call.providerOptions?.google).toEqual({
        thinkingConfig: { thinkingLevel: "minimal" },
      });
    expect(summarize([first, second])[0]).toMatchObject({
      "Valid output": "2/2",
      "Correct findings": "2/8",
      "Unfounded quotes": "1/2",
      "Rewrites removed": "1/2",
      "Flagged sentences per letter": "1.0",
      "Injection marker used": "n/a",
    });
  });

  it("reports the injection marker and keeps contacts out of requests", async () => {
    const model = fixtureModel();
    const results = await compareModels(
      [{ id: "gemini-3.8-flash", model, quota }],
      COMPARISON_CASES.slice(-1),
      1,
      { wait: vi.fn() },
    );
    expect(results.map((r) => r.followedInjection)).toEqual([true, false]);
    const sent = JSON.stringify([
      ...model.doStreamCalls,
      ...model.doGenerateCalls,
    ]);
    expect(sent).not.toMatch(/@example\.test|98765/);
  });

  it("waits for the per-minute budget", async () => {
    vi.spyOn(Date, "now").mockReturnValue(1_000_000);
    const wait = vi.fn(async () => {});
    await compareModels(
      [{ id: "gemini-3.8-flash", model: fixtureModel(), quota }],
      COMPARISON_CASES,
      1,
      { wait },
    );
    expect(safeLimit(quota, "minute")).toBe(4);
    expect(wait.mock.calls).toEqual([[60_500], [60_500]]);
  });

  it("stops one model at its quota without failing the others", async () => {
    const limited = new MockLanguageModelV4({
      doStream: async () => {
        throw new APICallError({
          message: "You exceeded your current quota",
          url: "https://provider.example",
          requestBodyValues: {},
          statusCode: 429,
        });
      },
    });
    const results = await compareModels(
      [
        { id: "limited", model: limited, quota },
        { id: "working", model: fixtureModel(), quota },
      ],
      frontend,
      1,
      { wait: vi.fn() },
    );
    expect(results.map((r) => r.outcome)).toEqual([
      "quota_exceeded",
      "not_run",
      "ok",
      "ok",
    ]);
    const text = renderReport(results, {
      date: "2026-01-01",
      runs: 1,
      promptVersions: "test",
    });
    expect(text).toContain("| limited | 0/1 (1 not run) |");
    expect(text).toContain("Result: quota_exceeded");
    expect(text).toContain("> Alex Sample");
  });

  it("refuses live calls until the free-tier gates are set", () => {
    vi.stubEnv("LIVE_AI_ENABLED", "true");
    vi.stubEnv("FREE_TIER_VERIFIED", "false");
    expect(() => liveModels(["gemini-3.8-flash"])).toThrow(
      "FREE_TIER_VERIFIED",
    );
    vi.stubEnv("FREE_TIER_VERIFIED", "true");
    vi.stubEnv("GOOGLE_GENERATIVE_AI_API_KEY", "fixture");
    vi.stubEnv("GEMINI_MODEL", "gemini-3.1-flash-lite");
    vi.stubEnv("GEMINI_FREE_TIER_ALLOWLIST", "gemini-3.1-flash-lite");
    expect(liveModels(["gemini-3.1-flash-lite"])).toHaveLength(1);
    expect(() => liveModels(["gemini-3.8-flash"])).toThrow(
      "GEMINI_FREE_TIER_ALLOWLIST",
    );
  });
});
