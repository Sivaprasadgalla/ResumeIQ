import { randomUUID } from "node:crypto";
import { Output, streamText, type LanguageModel } from "ai";
import { normalizeText, redactContacts } from "@/lib/pdf/text";
import { evaluateAndScoreAnalysis } from "@/lib/scoring/engine";
import {
  ANALYSIS_DISCLAIMER,
  aiAnalysisSchema,
  aiModelOutputSchema,
  SCORING_VERSION,
  type AnalysisReport,
  type TokenUsage,
} from "@/schemas/analysis";
import {
  configuredLimit,
  AI_CHUNK_TIMEOUT_MS,
  AI_FIRST_CHUNK_TIMEOUT_MS,
  AI_REQUEST_TIMEOUT_MS,
  MAX_OUTPUT_TOKENS,
  MAX_TRANSIENT_RETRIES,
  MODEL_TEMPERATURE,
  thinkingOptions,
} from "./config";
import { AnalysisError, mapAiError } from "./errors";
import { fitModelOutput } from "./model-output";
import {
  ANALYSIS_INSTRUCTIONS,
  buildAnalysisPrompt,
  PROMPT_VERSION,
} from "./prompts";

export type AnalysisStageUpdate =
  "requesting" | "receiving" | "validating_results" | "calculating_score";

export type RunAnalysisOptions = {
  resumeText: string;
  jobDescription: string;
  model: LanguageModel;
  modelId: string;
  signal?: AbortSignal;
  onStage?: (stage: AnalysisStageUpdate) => void;
  /** Counts only, so rewrite text never reaches the logs. */
  onRewrites?: (counts: RewriteCounts) => void;
};

export type RewriteCounts = {
  rewritesOffered: number;
  rewritesRemoved: number;
};

function sanitizeInputs(rawResume: string, rawJob: string) {
  const normalizedResume = redactContacts(normalizeText(rawResume));
  const normalizedJob = redactContacts(normalizeText(rawJob));

  if (
    !/[\p{L}\p{N}]/u.test(normalizedResume) ||
    !/[\p{L}\p{N}]/u.test(normalizedJob)
  ) {
    throw new AnalysisError(
      422,
      "insufficient_input",
      "Provide meaningful resume and job-description text before analysing.",
      false,
    );
  }

  return { normalizedResume, normalizedJob };
}

function normalizeTokenUsage(usage: {
  inputTokens?: number;
  outputTokens?: number;
  totalTokens?: number;
}): TokenUsage | undefined {
  const inputTokens =
    typeof usage.inputTokens === "number" ? usage.inputTokens : undefined;
  const outputTokens =
    typeof usage.outputTokens === "number" ? usage.outputTokens : undefined;
  const totalTokens =
    typeof usage.totalTokens === "number"
      ? usage.totalTokens
      : inputTokens !== undefined && outputTokens !== undefined
        ? inputTokens + outputTokens
        : undefined;

  if (
    inputTokens === undefined &&
    outputTokens === undefined &&
    totalTokens === undefined
  ) {
    return undefined;
  }

  return { inputTokens, outputTokens, totalTokens };
}

async function executeStreamAttempt(
  model: LanguageModel,
  modelId: string,
  prompt: string,
  signal: AbortSignal | undefined,
  onReceiving: () => void,
) {
  let receivedChunk = false;
  let capturedError: unknown = null;

  const result = streamText({
    model,
    instructions: ANALYSIS_INSTRUCTIONS,
    prompt,
    output: Output.object({ schema: aiModelOutputSchema }),
    maxOutputTokens: configuredLimit(
      "ANALYSIS_OUTPUT_TOKENS",
      MAX_OUTPUT_TOKENS,
    ),
    temperature: MODEL_TEMPERATURE,
    maxRetries: 0,
    abortSignal: signal,
    timeout: {
      totalMs: AI_REQUEST_TIMEOUT_MS,
      stepMs: AI_REQUEST_TIMEOUT_MS,
      firstChunkMs: AI_FIRST_CHUNK_TIMEOUT_MS,
      chunkMs: AI_CHUNK_TIMEOUT_MS,
    },
    providerOptions: thinkingOptions(modelId),
    onError({ error }) {
      capturedError = error;
    },
  });

  try {
    for await (const part of result.stream) {
      if (signal?.aborted) {
        throw new AnalysisError(
          499,
          "cancelled",
          "Analysis was cancelled.",
          true,
        );
      }

      if (
        !receivedChunk &&
        (part.type === "text-start" ||
          part.type === "text-delta" ||
          part.type === "reasoning-delta")
      ) {
        receivedChunk = true;
        onReceiving();
      }

      if (part.type === "error") {
        throw mapAiError(part.error, signal);
      }

      if (part.type === "finish") {
        if (part.finishReason === "content-filter") {
          throw new AnalysisError(
            422,
            "safety_blocked",
            "The processing service declined to process part of this content.",
            false,
          );
        }
        if (part.finishReason === "length") {
          throw new AnalysisError(
            502,
            "invalid_output",
            "The response exceeded the output limit before completing. Retry the analysis.",
            true,
          );
        }
      }
    }

    if (capturedError) {
      throw mapAiError(capturedError, signal);
    }

    const [rawOutput, usage] = await Promise.all([result.output, result.usage]);
    return { rawOutput, usage, receivedChunk };
  } catch (err) {
    const mapped = mapAiError(capturedError ?? err, signal);
    throw Object.assign(mapped, { receivedChunk });
  }
}

export async function runResumeAnalysis(
  options: RunAnalysisOptions,
): Promise<AnalysisReport> {
  const startedAt = Date.now();
  const { normalizedResume, normalizedJob } = sanitizeInputs(
    options.resumeText,
    options.jobDescription,
  );
  const prompt = buildAnalysisPrompt({
    resumeText: normalizedResume,
    jobDescription: normalizedJob,
  });

  options.onStage?.("requesting");

  let attemptResult:
    Awaited<ReturnType<typeof executeStreamAttempt>> | undefined;
  let lastError: AnalysisError | undefined;

  for (let attempt = 0; attempt <= MAX_TRANSIENT_RETRIES; attempt++) {
    try {
      attemptResult = await executeStreamAttempt(
        options.model,
        options.modelId,
        prompt,
        options.signal,
        () => options.onStage?.("receiving"),
      );
      break;
    } catch (error) {
      const mapped = mapAiError(error, options.signal);
      lastError = mapped;

      const canRetry =
        attempt < MAX_TRANSIENT_RETRIES &&
        !options.signal?.aborted &&
        mapped.code === "provider_unavailable";

      if (!canRetry) {
        throw mapped;
      }
    }
  }

  if (!attemptResult) {
    throw (
      lastError ??
      new AnalysisError(503, "provider_unavailable", "Analysis failed.", true)
    );
  }

  options.onStage?.("validating_results");

  const parsed = aiAnalysisSchema.safeParse(
    fitModelOutput(attemptResult.rawOutput),
  );
  if (!parsed.success) {
    throw new AnalysisError(
      502,
      "invalid_output",
      "The response did not match the expected structure. Retry the analysis.",
      true,
    );
  }

  options.onStage?.("calculating_score");

  const evaluated = evaluateAndScoreAnalysis(
    parsed.data,
    normalizedResume,
    undefined,
    normalizedJob,
  );
  const offered = attemptResult.rawOutput.suggestions.length;
  options.onRewrites?.({
    rewritesOffered: offered,
    rewritesRemoved: offered - evaluated.suggestions.length,
  });

  return {
    jobTitle: parsed.data.jobTitle,
    summary: parsed.data.summary,
    matchScore: evaluated.matchScore,
    rawScore: evaluated.rawScore,
    breakdown: evaluated.breakdown,
    requirements: evaluated.requirements,
    skillGroups: evaluated.skillGroups,
    strengths: parsed.data.strengths,
    weaknesses: parsed.data.weaknesses,
    suggestions: evaluated.suggestions,
    disclaimer: ANALYSIS_DISCLAIMER,
    metadata: {
      analysisId: randomUUID(),
      timestamp: new Date().toISOString(),
      model: options.modelId,
      promptVersion: PROMPT_VERSION,
      scoringVersion: SCORING_VERSION,
      durationMs: Math.max(0, Date.now() - startedAt),
      tokenUsage: normalizeTokenUsage(attemptResult.usage),
    },
  };
}
