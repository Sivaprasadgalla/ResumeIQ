import {
  analysisErrorPayloadSchema,
  analysisStreamEventSchema,
  type AnalysisErrorPayload,
  type AnalysisReport,
  type AnalysisStage,
} from "@/schemas/analysis";

export class ClientAnalysisError extends Error {
  constructor(public payload: AnalysisErrorPayload) {
    super(payload.message);
    this.name = "ClientAnalysisError";
  }
}

export async function requestAnalysisStream({
  resumeText,
  jobDescription,
  consent,
  signal,
  onStage,
}: {
  resumeText: string;
  jobDescription: string;
  consent: true;
  signal: AbortSignal;
  onStage: (stage: AnalysisStage) => void;
}): Promise<AnalysisReport> {
  const response = await fetch("/api/v1/analysis", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ resumeText, jobDescription, consent }),
    signal,
  });

  if (!response.ok) {
    let payload: unknown = null;
    try {
      payload = await response.json();
    } catch {
      throw new ClientAnalysisError({
        code: "provider_unavailable",
        message: "Analysis failed. Retry shortly.",
        retryable: true,
      });
    }

    const parsed =
      typeof payload === "object" && payload !== null && "error" in payload
        ? analysisErrorPayloadSchema.safeParse(
            (payload as { error: unknown }).error,
          )
        : null;

    if (parsed?.success) {
      throw new ClientAnalysisError(parsed.data);
    }

    throw new ClientAnalysisError({
      code: "provider_unavailable",
      message: "Analysis failed. Retry shortly.",
      retryable: true,
    });
  }

  const reader = response.body?.getReader();
  if (!reader) {
    throw new ClientAnalysisError({
      code: "invalid_output",
      message: "Analysis response stream was empty. Retry the analysis.",
      retryable: true,
    });
  }

  const decoder = new TextDecoder();
  let buffer = "";
  let completedReport: AnalysisReport | null = null;

  const processEventBlock = (block: string) => {
    const dataLines = block
      .split(/\r?\n/)
      .filter((line) => line.startsWith("data:"))
      .map((line) => line.slice(5).trim());

    if (dataLines.length === 0) return;

    let rawJson: unknown;
    try {
      rawJson = JSON.parse(dataLines.join("\n")) as unknown;
    } catch {
      throw new ClientAnalysisError({
        code: "invalid_output",
        message: "Received malformed analysis stream data.",
        retryable: true,
      });
    }

    const parsed = analysisStreamEventSchema.safeParse(rawJson);
    if (!parsed.success) {
      throw new ClientAnalysisError({
        code: "invalid_output",
        message: "Received an unrecognized analysis event.",
        retryable: true,
      });
    }

    const event = parsed.data;
    if (event.type === "progress") {
      onStage(event.stage);
    } else if (event.type === "error") {
      throw new ClientAnalysisError(event.error);
    } else if (event.type === "complete") {
      completedReport = event.report;
    }
  };

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      const blocks = buffer.split(/\r?\n\r?\n/);
      buffer = blocks.pop() ?? "";
      for (const block of blocks) {
        if (block.trim()) processEventBlock(block);
      }
    }

    buffer += decoder.decode();
    if (buffer.trim()) {
      processEventBlock(buffer);
    }
  } finally {
    reader.releaseLock();
  }

  if (!completedReport) {
    throw new ClientAnalysisError({
      code: "invalid_output",
      message:
        "The analysis stream ended before a complete report was received. Retry the analysis.",
      retryable: true,
    });
  }

  return completedReport;
}
