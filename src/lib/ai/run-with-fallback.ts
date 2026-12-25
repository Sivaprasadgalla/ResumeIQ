import type { LanguageModel } from "ai";
import { GuardError, reserve } from "@/lib/security/operations";
import { AnalysisError, mapAiError } from "./errors";
import { getGoogleAnalysisModelCandidates } from "./provider";
import {
  maxModelAttempts,
  type AiOperation,
  type ResolvedModel,
} from "./models";

const FALLBACK_CODES = new Set<AnalysisError["code"]>([
  "quota_exceeded",
  "rate_limited",
  "provider_unavailable",
  "unsupported_model",
  "invalid_output",
]);

function testModel(model: LanguageModel, operation: AiOperation) {
  return {
    id: "mock-model",
    displayName: "Test model",
    priority: 0,
    freeTier: true,
    structuredOutput: true,
    enabled: true,
    operations: [operation],
    quota: {
      requestsPerMinute: 60,
      requestsPerDay: 1000,
      tokensPerMinute: 1000000,
      utilization: 1,
    },
    model,
  } satisfies ResolvedModel;
}

/**
 * Reserves quota and runs one request, trying the next allowed model after a
 * model-level failure. The caller's own limits are charged once.
 */
export async function runWithFallback<T>(options: {
  request: Request;
  operation: AiOperation;
  payload: string;
  /** Names the operation in errors, such as "Letter generation". */
  label: string;
  /** Replaces the provider and its quota in tests. */
  model?: LanguageModel;
  run: (candidate: ResolvedModel) => Promise<T>;
}): Promise<T> {
  const { request, operation, model } = options;
  const attempts = (
    model
      ? [testModel(model, operation)]
      : getGoogleAnalysisModelCandidates(operation)
  ).slice(0, maxModelAttempts());
  let clientAdmissionApplied = false;

  for (const candidate of attempts) {
    let release: (() => Promise<void>) | undefined;
    try {
      if (!model)
        release = await reserve(
          request,
          operation,
          options.payload,
          candidate.id,
          candidate.quota,
          clientAdmissionApplied,
        );
      clientAdmissionApplied = true;
      return await options.run(candidate);
    } catch (error) {
      const mapped = mapAiError(error, request.signal);
      const guard = mapped instanceof GuardError ? mapped : null;
      // The caller's limits were already charged when only the model refused.
      if (guard?.scope === "model") clientAdmissionApplied = true;
      if (
        !FALLBACK_CODES.has(mapped.code) ||
        guard?.scope === "global" ||
        candidate === attempts.at(-1)
      )
        throw mapped;
    } finally {
      await release?.();
    }
  }
  throw new AnalysisError(
    503,
    "unsupported_model",
    options.label + " is unavailable with the current configuration.",
    false,
  );
}
