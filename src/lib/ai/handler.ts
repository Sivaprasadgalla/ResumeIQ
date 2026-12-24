import {
  enforceOrigin,
  GuardError,
  reserve,
  retryHeaders,
  logOperation,
} from "@/lib/security/operations";
import type { LanguageModel } from "ai";
import {
  analysisRequestSchema,
  MAX_ANALYSIS_BODY_BYTES,
  type AnalysisStreamEvent,
} from "@/schemas/analysis";
import { configuredLimit, isLiveAiEnabled } from "./config";
import { AnalysisError, mapAiError } from "./errors";
import { getGoogleAnalysisModelCandidates } from "./provider";
import { maxModelAttempts, type ResolvedModel } from "./models";
import { runResumeAnalysis, type RewriteCounts } from "./service";

const JSON_HEADERS = {
  "Cache-Control": "no-store",
};

const STREAM_HEADERS = {
  "Content-Type": "text/event-stream; charset=utf-8",
  "Cache-Control": "no-store, no-transform",
  Connection: "keep-alive",
  "X-Content-Type-Options": "nosniff",
};

export type AnalysisHandlerDeps = {
  model?: LanguageModel;
  modelId?: string;
  liveEnabled?: boolean;
};

export async function readJsonBody(request: Request): Promise<unknown> {
  const contentType = request.headers.get("content-type") ?? "";
  if (!/^application\/json(?:\s*;|$)/i.test(contentType)) {
    throw new AnalysisError(
      415,
      "content_type",
      "Send the analysis request as JSON.",
      false,
    );
  }

  const limit = configuredLimit("AI_BODY_LIMIT_BYTES", MAX_ANALYSIS_BODY_BYTES);
  const contentLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > limit) {
    throw new AnalysisError(
      413,
      "too_large",
      "Analysis payload exceeds the maximum allowed size.",
      false,
    );
  }

  const reader = request.body?.getReader();
  if (!reader) {
    throw new AnalysisError(
      400,
      "invalid_request",
      "Provide resume text, job description, and consent.",
      false,
    );
  }

  let expired = false;
  const timer = setTimeout(() => {
    expired = true;
    void reader.cancel().catch(() => {});
  }, 15000);
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (expired)
        throw new AnalysisError(
          408,
          "timeout",
          "Request body timed out.",
          true,
        );
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > limit) {
        void reader.cancel().catch(() => {});
        throw new AnalysisError(
          413,
          "too_large",
          "Analysis payload exceeds the maximum allowed size.",
          false,
        );
      }
      chunks.push(value);
    }
  } finally {
    clearTimeout(timer);
    reader.releaseLock();
  }

  const text = new TextDecoder().decode(Buffer.concat(chunks));
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new AnalysisError(
      400,
      "invalid_request",
      "Invalid JSON payload.",
      false,
    );
  }
}

function formatSseEvent(event: AnalysisStreamEvent): Uint8Array {
  return new TextEncoder().encode(
    `event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`,
  );
}

function canTryAnotherModel(error: AnalysisError) {
  if (
    error.code === "invalid_credentials" ||
    error.code === "invalid_request"
  ) {
    return false;
  }
  return (
    (error.code === "quota_exceeded" ||
      error.code === "rate_limited" ||
      error.code === "provider_unavailable" ||
      error.code === "unsupported_model" ||
      error.code === "invalid_output") &&
    (error as AnalysisError & { scope?: string }).scope !== "global"
  );
}

export async function handleAnalysisPost(
  request: Request,
  deps?: AnalysisHandlerDeps,
): Promise<Response> {
  const started = Date.now();
  try {
    enforceOrigin(request);
    const rawBody = await readJsonBody(request);
    const parsed = analysisRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      throw new AnalysisError(
        400,
        "invalid_request",
        parsed.error.issues[0]?.message ?? "Invalid analysis request.",
        false,
      );
    }

    const live = deps?.liveEnabled ?? isLiveAiEnabled();
    if (!live) {
      throw new AnalysisError(
        503,
        "ai_disabled",
        "Live analysis is disabled in this environment.",
        false,
      );
    }

    const candidates: ResolvedModel[] = deps?.model
      ? [
          {
            id: deps.modelId ?? "mock-gemini-flash",
            displayName: "Test model",
            priority: 0,
            freeTier: true,
            structuredOutput: true,
            enabled: true,
            operations: ["analysis", "letter"],
            quota: {
              requestsPerMinute: 60,
              requestsPerDay: 1000,
              tokensPerMinute: 1000000,
              utilization: 1,
            },
            model: deps.model,
          },
        ]
      : getGoogleAnalysisModelCandidates("analysis");
    if (!candidates.length) {
      throw new AnalysisError(
        503,
        "unsupported_model",
        "Analysis is unavailable with the current configuration.",
        false,
      );
    }
    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        const emit = (event: AnalysisStreamEvent) => {
          if (request.signal.aborted) return;
          try {
            controller.enqueue(formatSseEvent(event));
          } catch {
            // Stream already closed by consumer.
          }
        };

        try {
          emit({ type: "progress", stage: "validating" });
          let report: Awaited<ReturnType<typeof runResumeAnalysis>> | undefined;
          let lastError: AnalysisError | undefined;
          let rewrites: RewriteCounts | undefined;
          let clientAdmissionApplied = false;
          const attempts = candidates.slice(0, maxModelAttempts());
          for (const candidate of attempts) {
            let release: (() => Promise<void>) | undefined;
            try {
              release = deps?.model
                ? async () => {}
                : await reserve(
                    request,
                    "analysis",
                    JSON.stringify(parsed.data),
                    candidate.id,
                    candidate.quota,
                    clientAdmissionApplied,
                  );
              clientAdmissionApplied = true;
              report = await runResumeAnalysis({
                resumeText: parsed.data.resumeText,
                jobDescription: parsed.data.jobDescription,
                model: candidate.model,
                modelId: candidate.id,
                signal: request.signal,
                onStage: (stage) => emit({ type: "progress", stage }),
                onRewrites: (counts) => (rewrites = counts),
              });
              break;
            } catch (error) {
              const mapped = mapAiError(error, request.signal);
              lastError = mapped;
              // The caller's limits were already charged when only the model refused.
              if (mapped instanceof GuardError && mapped.scope === "model")
                clientAdmissionApplied = true;
              if (!canTryAnotherModel(mapped) || candidate === attempts.at(-1))
                throw mapped;
            } finally {
              await release?.();
            }
          }
          if (!report) {
            throw (
              lastError ??
              new AnalysisError(
                503,
                "provider_unavailable",
                "Analysis could not be completed.",
                true,
              )
            );
          }

          emit({ type: "complete", report });
          logOperation("analysis", started, 200, undefined, rewrites);
        } catch (err) {
          const mapped = mapAiError(err, request.signal);
          emit({ type: "error", error: mapped.toPayload() });
          logOperation("analysis", started, mapped.status, mapped.code);
        } finally {
          try {
            controller.close();
          } catch {
            // Ignore double close on aborted streams.
          }
        }
      },
    });

    return new Response(stream, {
      status: 200,
      headers: STREAM_HEADERS,
    });
  } catch (err) {
    const mapped = mapAiError(err, request.signal);
    logOperation("analysis", started, mapped.status, mapped.code);
    return Response.json(
      { error: mapped.toPayload() },
      {
        status: mapped.status,
        headers: { ...JSON_HEADERS, ...retryHeaders(err) },
      },
    );
  }
}
