import { createGoogleGenerativeAI } from "@ai-sdk/google";
import type { LanguageModel } from "ai";
import { createHmac } from "node:crypto";
import { getAiRuntimeConfig } from "./config";

export type AiOperation = "analysis" | "letter" | "tailor";

export type ModelQuota = {
  requestsPerMinute: number;
  requestsPerDay: number;
  tokensPerMinute: number;
  utilization: number;
};

export type AiModelDefinition = {
  id: string;
  displayName: string;
  priority: number;
  freeTier: boolean;
  structuredOutput: boolean;
  enabled: boolean;
  operations: readonly AiOperation[];
  quota: ModelQuota;
};

const VERIFIED_MODELS: readonly AiModelDefinition[] = [
  {
    id: "gemini-3.1-flash-lite",
    displayName: "Gemini 3.1 Flash Lite",
    priority: 1,
    freeTier: true,
    structuredOutput: true,
    enabled: true,
    operations: ["analysis", "letter", "tailor"],
    quota: {
      requestsPerMinute: 15,
      requestsPerDay: 500,
      tokensPerMinute: 250000,
      utilization: 0.8,
    },
  },
  {
    id: "gemini-3.5-flash-lite",
    displayName: "Gemini 3.5 Flash Lite",
    priority: 2,
    freeTier: true,
    structuredOutput: true,
    enabled: true,
    operations: ["analysis", "letter", "tailor"],
    quota: {
      requestsPerMinute: 15,
      requestsPerDay: 500,
      tokensPerMinute: 250000,
      utilization: 0.8,
    },
  },
  {
    id: "gemini-3.8-flash",
    displayName: "Gemini 3.8 Flash",
    priority: 3,
    freeTier: true,
    structuredOutput: true,
    enabled: true,
    operations: ["analysis", "letter", "tailor"],
    quota: {
      requestsPerMinute: 5,
      requestsPerDay: 20,
      tokensPerMinute: 250000,
      utilization: 0.8,
    },
  },
  {
    id: "gemini-3.6-flash",
    displayName: "Gemini 3.6 Flash",
    priority: 4,
    freeTier: true,
    structuredOutput: true,
    enabled: true,
    operations: ["analysis", "letter", "tailor"],
    quota: {
      requestsPerMinute: 5,
      requestsPerDay: 20,
      tokensPerMinute: 250000,
      utilization: 0.8,
    },
  },
  {
    id: "gemini-3-flash-preview",
    displayName: "Gemini 3 Flash",
    priority: 5,
    freeTier: true,
    structuredOutput: true,
    enabled: true,
    operations: ["analysis", "letter", "tailor"],
    quota: {
      requestsPerMinute: 5,
      requestsPerDay: 20,
      tokensPerMinute: 250000,
      utilization: 0.8,
    },
  },
];

function parseAllowlist() {
  const raw = process.env.GEMINI_FREE_TIER_ALLOWLIST?.trim();
  const fallback = process.env.GEMINI_MODEL?.trim()
    ? [process.env.GEMINI_MODEL.trim()]
    : [];
  return new Set(
    (raw ? raw.split(",") : fallback)
      .map((model) => model.trim())
      .filter(Boolean),
  );
}

function quotaOverride(model: AiModelDefinition): ModelQuota {
  const raw = process.env.GEMINI_QUOTA_OVERRIDES;
  if (!raw) return model.quota;
  try {
    const overrides = JSON.parse(raw) as Record<string, Partial<ModelQuota>>;
    const override = overrides[model.id];
    if (!override) return model.quota;
    return {
      requestsPerMinute:
        override.requestsPerMinute ?? model.quota.requestsPerMinute,
      requestsPerDay: override.requestsPerDay ?? model.quota.requestsPerDay,
      tokensPerMinute: override.tokensPerMinute ?? model.quota.tokensPerMinute,
      utilization: override.utilization ?? model.quota.utilization,
    };
  } catch {
    return model.quota;
  }
}

export function getModelRegistry(): AiModelDefinition[] {
  const allowlist = parseAllowlist();
  const routing = process.env.GEMINI_MODEL_ROUTING_ENABLED !== "false";
  return VERIFIED_MODELS.map((model) => ({
    ...model,
    enabled:
      model.enabled &&
      model.freeTier &&
      model.structuredOutput &&
      allowlist.has(model.id),
    quota: quotaOverride(model),
  })).filter(
    (model) => routing || model.id === process.env.GEMINI_MODEL?.trim(),
  );
}

export type ResolvedModel = AiModelDefinition & { model: LanguageModel };

export function getGoogleAnalysisModels(
  operation: AiOperation,
): ResolvedModel[] {
  const { apiKey, modelId: primaryId } = getAiRuntimeConfig();
  const google = createGoogleGenerativeAI({ apiKey });
  const fallback = process.env.GEMINI_MODEL_FALLBACK_ENABLED !== "false";
  const registry = getModelRegistry()
    .filter(
      (definition) =>
        definition.enabled && definition.operations.includes(operation),
    )
    .filter((definition) => fallback || definition.id === primaryId)
    .sort((a, b) =>
      a.id === primaryId
        ? -1
        : b.id === primaryId
          ? 1
          : a.priority - b.priority,
    );
  return registry.map((definition) => ({
    ...definition,
    model: google(definition.id),
  }));
}

export function modelKey(modelId: string) {
  return createHmac("sha256", process.env.RATE_LIMIT_SECRET ?? "model-key")
    .update(modelId)
    .digest("hex")
    .slice(0, 24);
}

export function maxModelAttempts() {
  const value = Number(process.env.GEMINI_MAX_MODEL_ATTEMPTS ?? 3);
  return Number.isInteger(value) && value >= 1 && value <= 5 ? value : 3;
}
