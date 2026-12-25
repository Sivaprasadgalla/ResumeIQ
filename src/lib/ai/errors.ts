import {
  APICallError,
  EmptyResponseBodyError,
  JSONParseError,
  LoadAPIKeyError,
  NoContentGeneratedError,
  NoObjectGeneratedError,
  NoOutputGeneratedError,
  NoSuchModelError,
  RetryError,
  StreamProviderError,
  TypeValidationError,
} from "ai";
import { ScoringError } from "@/lib/scoring/engine";
import type {
  AnalysisErrorCode,
  AnalysisErrorPayload,
} from "@/schemas/analysis";

export class AnalysisError extends Error {
  constructor(
    public status: number,
    public code: AnalysisErrorCode,
    message: string,
    public retryable = false,
  ) {
    super(message);
    this.name = "AnalysisError";
  }

  toPayload(): AnalysisErrorPayload {
    return {
      code: this.code,
      message: this.message,
      retryable: this.retryable,
    };
  }
}

function classifyProviderStatus(
  statusCode: number | undefined,
  rawMessage: string,
): AnalysisError {
  const lower = rawMessage.toLowerCase();

  if (
    statusCode === 401 ||
    statusCode === 403 ||
    /api key|unauthorized|permission/i.test(lower)
  ) {
    return new AnalysisError(
      503,
      "invalid_credentials",
      "Processing service authentication failed. Verify server credentials.",
      false,
    );
  }

  if (statusCode === 404 || /model.*not found|unsupported model/i.test(lower)) {
    return new AnalysisError(
      503,
      "unsupported_model",
      "Analysis is unavailable with the current configuration.",
      false,
    );
  }

  if (
    /quota|billing|resource_exhausted|exceeded your current quota/i.test(lower)
  ) {
    return new AnalysisError(
      429,
      "quota_exceeded",
      "Processing quota is exhausted. Try again later.",
      false,
    );
  }

  if (statusCode === 429 || /rate limit|too many requests/i.test(lower)) {
    return new AnalysisError(
      429,
      "rate_limited",
      "Processing service rate limit reached. Wait a moment before retrying.",
      false,
    );
  }

  if (/safety|blocked|content.?filter|finish.?reason/i.test(lower)) {
    return new AnalysisError(
      422,
      "safety_blocked",
      "The processing service declined to process part of this content.",
      false,
    );
  }

  if (
    statusCode === 408 ||
    statusCode === 504 ||
    /timeout|timed out/i.test(lower)
  ) {
    return new AnalysisError(
      504,
      "timeout",
      "Analysis timed out before completing. Retry shortly.",
      true,
    );
  }

  if (statusCode === 400) {
    return new AnalysisError(
      400,
      "invalid_request",
      "The analysis request could not be accepted by the processing service.",
      false,
    );
  }

  return new AnalysisError(
    503,
    "provider_unavailable",
    "The processing service is temporarily unavailable. Retry shortly.",
    true,
  );
}

export function mapAiError(
  error: unknown,
  signal?: AbortSignal,
): AnalysisError {
  if (error instanceof AnalysisError) {
    return error;
  }

  if (error instanceof ScoringError) {
    return new AnalysisError(422, error.code, error.message, false);
  }

  if (
    signal?.aborted ||
    (error instanceof Error &&
      (error.name === "AbortError" ||
        error.name === "ResponseAborted" ||
        /aborted|cancelled|canceled/i.test(error.message)))
  ) {
    if (error instanceof Error && /timed out|timeout/i.test(error.message)) {
      return new AnalysisError(
        504,
        "timeout",
        "Analysis timed out before completing. Retry shortly.",
        true,
      );
    }
    return new AnalysisError(499, "cancelled", "Analysis was cancelled.", true);
  }

  if (error instanceof Error && /timed out|timeout/i.test(error.message)) {
    return new AnalysisError(
      504,
      "timeout",
      "Analysis timed out before completing. Retry shortly.",
      true,
    );
  }

  if (LoadAPIKeyError.isInstance(error)) {
    return new AnalysisError(
      503,
      "missing_credentials",
      "External processing is not configured on the server.",
      false,
    );
  }

  if (NoSuchModelError.isInstance(error)) {
    return new AnalysisError(
      503,
      "unsupported_model",
      "Analysis is unavailable with the current configuration.",
      false,
    );
  }

  if (
    NoObjectGeneratedError.isInstance(error) ||
    NoOutputGeneratedError.isInstance(error) ||
    TypeValidationError.isInstance(error) ||
    JSONParseError.isInstance(error) ||
    NoContentGeneratedError.isInstance(error) ||
    EmptyResponseBodyError.isInstance(error)
  ) {
    return new AnalysisError(
      502,
      "invalid_output",
      "The response did not match the expected structure. Retry the analysis.",
      true,
    );
  }

  if (RetryError.isInstance(error)) {
    return mapAiError(error.lastError, signal);
  }

  if (APICallError.isInstance(error)) {
    return classifyProviderStatus(error.statusCode, error.message);
  }

  if (StreamProviderError.isInstance(error)) {
    return classifyProviderStatus(error.statusCode, error.message);
  }

  if (error instanceof Error) {
    if (
      /fetch failed|network|econnreset|enotfound|etimedout/i.test(error.message)
    ) {
      return new AnalysisError(
        503,
        "provider_unavailable",
        "Unable to reach the processing service. Check connectivity and retry.",
        true,
      );
    }
  }

  return new AnalysisError(
    503,
    "provider_unavailable",
    "Analysis could not be completed. Retry shortly.",
    true,
  );
}
