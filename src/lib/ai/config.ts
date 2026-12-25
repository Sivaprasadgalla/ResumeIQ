import supportedModels from "./supported-models.json";
import { AnalysisError } from "./errors";

export const SUPPORTED_STRUCTURED_FLASH_MODELS = new Set(supportedModels);

export const MINIMAL_THINKING_FLASH_MODELS = new Set([
  "gemini-3.6-flash",
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite",
  "gemini-3-flash-preview",
  "gemini-3.1-flash-lite-preview",
  "gemini-3.5-flash",
]);

export function configuredLimit(name: string, ceiling: number) {
  const value = process.env[name];
  if (!value) return ceiling;
  const limit = Number(value);
  if (!Number.isInteger(limit) || limit < 1 || limit > ceiling)
    throw new AnalysisError(
      503,
      "ai_disabled",
      "The server request limits need configuration.",
    );
  return limit;
}
export const MAX_OUTPUT_TOKENS = 8192;
export const MAX_TAILOR_OUTPUT_TOKENS = 8192;
export const AI_REQUEST_TIMEOUT_MS = 90_000;
export const AI_FIRST_CHUNK_TIMEOUT_MS = 60_000;
export const AI_CHUNK_TIMEOUT_MS = 30_000;
export const MAX_TRANSIENT_RETRIES = 0;
export const MODEL_TEMPERATURE = 0.1;
/** Higher than analysis, which small models need to reword a line at all. */
export const TAILOR_TEMPERATURE = 0.5;

export function supportsMinimalThinking(modelId: string): boolean {
  return MINIMAL_THINKING_FLASH_MODELS.has(modelId);
}

/** Thinking shares the output token budget, so request the lowest level available. */
export function thinkingOptions(modelId: string) {
  return {
    google: {
      thinkingConfig: {
        thinkingLevel: supportsMinimalThinking(modelId)
          ? ("minimal" as const)
          : ("low" as const),
      },
    },
  };
}

function assertServerOnly() {
  if (typeof window !== "undefined") {
    throw new Error("AI configuration cannot run in a browser bundle.");
  }
}

export function isLiveAiEnabled(): boolean {
  assertServerOnly();
  return (
    process.env.LIVE_AI_ENABLED === "true" &&
    process.env.FREE_TIER_VERIFIED === "true"
  );
}

export function isSupportedStructuredFlashModel(modelId: string): boolean {
  return SUPPORTED_STRUCTURED_FLASH_MODELS.has(modelId);
}

export type AiRuntimeConfig = {
  apiKey: string;
  modelId: string;
};

export function getAiRuntimeConfig(): AiRuntimeConfig {
  assertServerOnly();
  const apiKey = process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim() ?? "";
  if (!apiKey) {
    throw new AnalysisError(
      503,
      "missing_credentials",
      "External processing is not configured on the server.",
      false,
    );
  }

  const modelId = process.env.GEMINI_MODEL?.trim() ?? "";
  if (!modelId) {
    throw new AnalysisError(
      503,
      "unsupported_model",
      "External processing setup is incomplete.",
      false,
    );
  }

  if (!isSupportedStructuredFlashModel(modelId)) {
    throw new AnalysisError(
      503,
      "unsupported_model",
      "External processing configuration is unsupported.",
      false,
    );
  }

  return { apiKey, modelId };
}
