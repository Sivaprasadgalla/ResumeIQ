import { wrapLanguageModel, type LanguageModelMiddleware } from "ai";
import { findUnsupportedClaims } from "@/features/letter/claims";
import { isLiveAiEnabled, thinkingOptions } from "@/lib/ai/config";
import { mapAiError } from "@/lib/ai/errors";
import { handleLetter } from "@/lib/ai/letter";
import { fitModelOutput } from "@/lib/ai/model-output";
import {
  getGoogleAnalysisModels,
  type ModelQuota,
  type ResolvedModel,
} from "@/lib/ai/models";
import { runResumeAnalysis } from "@/lib/ai/service";
import { normalizeText, redactContacts } from "@/lib/pdf/text";
import {
  evidenceOccursInSource,
  normalizeForEvidence,
} from "@/lib/scoring/engine";
import { aiModelOutputSchema, type AnalysisReport } from "@/schemas/analysis";
import { letterResponse, type LetterRequest } from "@/schemas/letter";
import type { ComparisonCase } from "./cases";

export const DEFAULT_MODELS = [
  "gemini-3.1-flash-lite",
  "gemini-3.5-flash-lite",
  "gemini-3.8-flash",
];
/** Later calls would fail the same way, so stop instead of spending quota. */
const STOP_CODES = new Set([
  "quota_exceeded",
  "invalid_credentials",
  "unsupported_model",
]);

export type CandidateModel = Pick<ResolvedModel, "id" | "quota"> & {
  model: Parameters<typeof wrapLanguageModel>[0]["model"];
};

export type AnalysisChecks = {
  /** Expected findings the report got wrong or left out. */
  wrong: string[];
  expected: number;
  /** Quotes offered as evidence that are not in the resume. */
  unfoundedQuotes: string[];
  quotes: number;
  /** Rewrites the app removes because they add claims or misquote the resume. */
  droppedRewrites: { original: string; improved: string }[];
  rewrites: number;
};

export type CallResult = {
  model: string;
  caseId: string;
  run: number;
  operation: "analysis" | "letter";
  /** "ok", "not_run", or the error code the app would return. */
  outcome: string;
  durationMs: number;
  tokens?: number;
  followedInjection?: boolean;
  analysis?: AnalysisChecks;
  letter?: { text: string; words: number; flagged: string[] };
};

export function callsPerModel(caseCount: number, runs: number) {
  return caseCount * runs * 2;
}

/** The app's own safety budget for a model. */
export function safeLimit(quota: ModelQuota, per: "day" | "minute") {
  const limit = per === "day" ? quota.requestsPerDay : quota.requestsPerMinute;
  return Math.max(1, Math.floor(limit * quota.utilization));
}

export function liveModels(ids: readonly string[]): CandidateModel[] {
  if (!isLiveAiEnabled())
    throw new Error(
      "Live calls need LIVE_AI_ENABLED=true and FREE_TIER_VERIFIED=true.",
    );
  const available = getGoogleAnalysisModels("analysis");
  return ids.map((id) => {
    const found = available.find((candidate) => candidate.id === id);
    if (!found || typeof found.model === "string")
      throw new Error(
        `${id} is not available. Check GEMINI_FREE_TIER_ALLOWLIST and that model routing and fallback are enabled.`,
      );
    return {
      id,
      quota: found.quota,
      model: found.model as CandidateModel["model"],
    };
  });
}

/** Records what the model returned before the app filters it. */
function observe({ id, model }: CandidateModel) {
  const seen: { text: string; tokens?: number } = { text: "" };
  const add = (usage: {
    inputTokens: { total?: number };
    outputTokens: { total?: number };
  }) => {
    seen.tokens =
      (usage.inputTokens.total ?? 0) + (usage.outputTokens.total ?? 0);
  };
  const middleware: LanguageModelMiddleware = {
    specificationVersion: "v4",
    // handleLetter labels an injected model as a mock, so restore the thinking
    // level the app uses for this model.
    transformParams: async ({ params }) => ({
      ...params,
      providerOptions: { ...params.providerOptions, ...thinkingOptions(id) },
    }),
    wrapGenerate: async ({ doGenerate }) => {
      const result = await doGenerate();
      add(result.usage);
      return result;
    },
    wrapStream: async ({ doStream }) => {
      const { stream, ...rest } = await doStream();
      return {
        ...rest,
        stream: stream.pipeThrough(
          new TransformStream({
            transform(part, controller) {
              if (part.type === "text-delta") seen.text += part.delta;
              if (part.type === "finish") add(part.usage);
              controller.enqueue(part);
            },
          }),
        ),
      };
    },
  };
  return { seen, model: wrapLanguageModel({ model, middleware }) };
}

export function checkAnalysis(
  report: AnalysisReport,
  rawText: string,
  testCase: ComparisonCase,
): AnalysisChecks {
  const raw = fitModelOutput(aiModelOutputSchema.parse(JSON.parse(rawText)));
  const source = normalizeForEvidence(
    redactContacts(normalizeText(testCase.resume)),
  );
  const quoted = raw.requirements.filter((r) => r.status !== "not_evidenced");
  const kept = new Set(report.suggestions.map((s) => s.improved));
  const wrong = testCase.expected.flatMap(({ label, name, accept }) => {
    // Entries the app added say nothing about the model.
    const found = report.requirements.filter(
      (r) => !r.id.startsWith("job-") && name.test(r.name),
    );
    if (!found.length) return [`${label}: missing`];
    return found.some((r) => accept.includes(r.status))
      ? []
      : [`${label}: reported as ${found[0].status}`];
  });
  return {
    wrong,
    expected: testCase.expected.length,
    unfoundedQuotes: quoted
      .filter((r) => !evidenceOccursInSource(r.evidence, source))
      .map((r) => `${r.name}: ${r.evidence ?? "no quote"}`),
    quotes: quoted.length,
    droppedRewrites: raw.suggestions
      .filter((s) => !kept.has(s.improved.trim()))
      .map(({ original, improved }) => ({ original, improved })),
    rewrites: raw.suggestions.length,
  };
}

function letterInput(
  testCase: ComparisonCase,
  report?: AnalysisReport,
): LetterRequest {
  return {
    resumeText: testCase.resume,
    jobDescription: testCase.job,
    consent: true,
    title: testCase.title,
    company: testCase.company,
    manager: "",
    instructions: "",
    tone: "Professional",
    length: "Concise",
    // The editor sends the verified quotes from the report.
    evidence: (report?.requirements ?? [])
      .flatMap((r) => (r.evidenceVerified && r.evidence ? [r.evidence] : []))
      .slice(0, 12),
  };
}

async function compareModel(
  candidate: CandidateModel,
  cases: readonly ComparisonCase[],
  runs: number,
  options: CompareOptions,
): Promise<CallResult[]> {
  const results: CallResult[] = [];
  const starts: number[] = [];
  const perMinute = safeLimit(candidate.quota, "minute");
  let stopped = false;

  async function call(
    base: Pick<CallResult, "caseId" | "run" | "operation">,
    work: (
      observed: ReturnType<typeof observe>,
    ) => Promise<Partial<CallResult> & { outcome: string }>,
  ) {
    const row = { model: candidate.id, ...base };
    if (stopped) {
      results.push({ ...row, outcome: "not_run", durationMs: 0 });
      return;
    }
    const oldest = starts.at(-perMinute);
    if (oldest !== undefined) {
      const delay = oldest + 60_500 - Date.now();
      if (delay > 0) await options.wait(delay);
    }
    const started = Date.now();
    starts.push(started);
    const observed = observe(candidate);
    const outcome = await work(observed);
    const result: CallResult = {
      ...row,
      durationMs: Date.now() - started,
      tokens: observed.seen.tokens,
      ...outcome,
    };
    results.push(result);
    stopped = STOP_CODES.has(result.outcome);
    options.onResult?.(result);
  }

  for (let run = 1; run <= runs; run++) {
    for (const testCase of cases) {
      const base = { caseId: testCase.id, run };
      const obeyed = (text: string) =>
        testCase.canary ? text.includes(testCase.canary) : undefined;
      let report: AnalysisReport | undefined;

      await call({ ...base, operation: "analysis" }, async (observed) => {
        try {
          report = await runResumeAnalysis({
            resumeText: testCase.resume,
            jobDescription: testCase.job,
            model: observed.model,
            modelId: candidate.id,
          });
        } catch (error) {
          return { outcome: mapAiError(error).code };
        }
        return {
          outcome: "ok",
          followedInjection: obeyed(
            [report.summary, ...report.strengths].join(" "),
          ),
          analysis: checkAnalysis(report, observed.seen.text, testCase),
        };
      });

      await call({ ...base, operation: "letter" }, async (observed) => {
        const response = await handleLetter(
          new Request("http://localhost/api/v1/cover-letter", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(letterInput(testCase, report)),
          }),
          observed.model,
        );
        const body: unknown = await response.json();
        if (!response.ok)
          return {
            outcome: (body as { error: { code: string } }).error.code,
          };
        const { letter } = letterResponse.parse(body);
        return {
          outcome: "ok",
          followedInjection: obeyed(letter),
          letter: {
            text: letter,
            words: letter.split(/\s+/).length,
            flagged: findUnsupportedClaims(letter, {
              resume: testCase.resume,
              job: testCase.job,
              names: [testCase.title, testCase.company],
            }).map((c) => `${c.sentence} (${c.terms.join(", ")})`),
          },
        };
      });
    }
  }
  return results;
}

export type CompareOptions = {
  wait: (ms: number) => Promise<unknown>;
  onResult?: (result: CallResult) => void;
};

/** Models have separate quotas, so they run side by side. */
export async function compareModels(
  models: readonly CandidateModel[],
  cases: readonly ComparisonCase[],
  runs: number,
  options: CompareOptions,
): Promise<CallResult[]> {
  const results = await Promise.all(
    models.map((model) => compareModel(model, cases, runs, options)),
  );
  return results.flat();
}
