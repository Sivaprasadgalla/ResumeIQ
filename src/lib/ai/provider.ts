import { createGoogleGenerativeAI } from "@ai-sdk/google";
import type { LanguageModel } from "ai";
import { getAiRuntimeConfig } from "./config";
import {
  getGoogleAnalysisModels,
  type AiOperation,
  type ResolvedModel,
} from "./models";

export type ResolvedAnalysisModel = {
  model: LanguageModel;
  modelId: string;
};

export function getGoogleAnalysisModel(): ResolvedAnalysisModel {
  const { apiKey, modelId } = getAiRuntimeConfig();
  const google = createGoogleGenerativeAI({ apiKey });
  return {
    model: google(modelId),
    modelId,
  };
}

export function getGoogleAnalysisModelCandidates(
  operation: AiOperation,
): ResolvedModel[] {
  return getGoogleAnalysisModels(operation);
}
