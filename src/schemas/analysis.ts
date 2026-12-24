import { z } from "zod";
import {
  jobSchema,
  MAX_RESUME_CHARS,
  textSchema,
} from "@/features/resume/validation";

export const PROMPT_VERSION = "1.2.0";
export const SCORING_VERSION = "1.1.0";
export const MAX_ANALYSIS_BODY_BYTES = 64 * 1024;
export const ANALYSIS_DISCLAIMER =
  "Compatibility estimate based on provided text evidence, not an official ATS score or hiring probability.";

export const requirementCategorySchema = z.enum([
  "skills",
  "experience",
  "keywords",
  "qualifications",
]);
export type RequirementCategory = z.infer<typeof requirementCategorySchema>;

export const requirementPrioritySchema = z.enum(["required", "preferred"]);
export type RequirementPriority = z.infer<typeof requirementPrioritySchema>;

export const requirementStatusSchema = z.enum([
  "matched",
  "partial",
  "not_evidenced",
]);
export type RequirementStatus = z.infer<typeof requirementStatusSchema>;

export const analysisRequestSchema = z.strictObject({
  resumeText: textSchema.refine(
    (v) => v.trim().length > 0 && v.length <= MAX_RESUME_CHARS,
    "Provide extracted resume text within 30,000 characters.",
  ),
  jobDescription: jobSchema,
  consent: z.literal(true, {
    error: "Confirm external processing before analysing.",
  }),
});
export type AnalysisRequest = z.infer<typeof analysisRequestSchema>;

export const aiRequirementSchema = z.object({
  id: z.string().trim().min(1).max(64),
  category: requirementCategorySchema,
  name: z.string().trim().min(1).max(160),
  priority: requirementPrioritySchema,
  status: requirementStatusSchema,
  evidence: z.string().trim().max(500).nullable(),
  reason: z.string().trim().min(1).max(400),
});
export type AiRequirement = z.infer<typeof aiRequirementSchema>;

export const aiSuggestionSchema = z.object({
  section: z.string().trim().min(1).max(100),
  original: z.string().trim().min(1).max(600),
  improved: z.string().trim().min(1).max(600),
  reason: z.string().trim().min(1).max(400),
});
export type AiSuggestion = z.infer<typeof aiSuggestionSchema>;

export const aiAnalysisSchema = z.object({
  jobTitle: z.string().trim().min(1).max(160),
  summary: z.string().trim().min(1).max(1200),
  requirements: z.array(aiRequirementSchema).min(1).max(60),
  strengths: z.array(z.string().trim().min(1).max(300)).max(12),
  weaknesses: z.array(z.string().trim().min(1).max(300)).max(12),
  suggestions: z.array(aiSuggestionSchema).max(12),
});
export type AiAnalysisOutput = z.infer<typeof aiAnalysisSchema>;

/**
 * Provider-compatible schema without minLength/maxLength/minItems/maxItems
 * constraints that exceed Gemini's constrained-decoding state budget.
 * Completed responses are strictly validated against `aiAnalysisSchema`.
 */
export const aiModelOutputSchema = z.object({
  jobTitle: z.string(),
  summary: z.string(),
  requirements: z.array(
    z.object({
      id: z.string(),
      category: requirementCategorySchema,
      name: z.string(),
      priority: requirementPrioritySchema,
      status: requirementStatusSchema,
      evidence: z.string().nullable(),
      reason: z.string(),
    }),
  ),
  strengths: z.array(z.string()),
  weaknesses: z.array(z.string()),
  suggestions: z.array(
    z.object({
      section: z.string(),
      original: z.string(),
      improved: z.string(),
      reason: z.string(),
    }),
  ),
});

export const evaluatedRequirementSchema = aiRequirementSchema.extend({
  evidenceVerified: z.boolean(),
});
export type EvaluatedRequirement = z.infer<typeof evaluatedRequirementSchema>;

export const evaluatedSuggestionSchema = aiSuggestionSchema.extend({
  originalVerified: z.boolean(),
});
export type EvaluatedSuggestion = z.infer<typeof evaluatedSuggestionSchema>;

export const categoryBreakdownSchema = z.object({
  score: z.number().min(0).max(100).nullable(),
  applicable: z.boolean(),
  baseWeight: z.number().min(0).max(1),
  appliedWeight: z.number().min(0).max(1),
  counts: z.object({
    matched: z.number().int().nonnegative(),
    partial: z.number().int().nonnegative(),
    notEvidenced: z.number().int().nonnegative(),
  }),
});
export type CategoryBreakdown = z.infer<typeof categoryBreakdownSchema>;

export const tokenUsageSchema = z.object({
  inputTokens: z.number().int().nonnegative().optional(),
  outputTokens: z.number().int().nonnegative().optional(),
  totalTokens: z.number().int().nonnegative().optional(),
});
export type TokenUsage = z.infer<typeof tokenUsageSchema>;

export const analysisMetadataSchema = z.object({
  analysisId: z.string().min(1),
  timestamp: z.string().min(1),
  model: z.string().min(1),
  promptVersion: z.string().min(1),
  scoringVersion: z.string().min(1),
  durationMs: z.number().int().nonnegative(),
  tokenUsage: tokenUsageSchema.optional(),
});
export type AnalysisMetadata = z.infer<typeof analysisMetadataSchema>;

export const analysisReportSchema = z.object({
  jobTitle: z.string().min(1),
  summary: z.string().min(1),
  matchScore: z.number().int().min(0).max(100),
  rawScore: z.number().min(0).max(100),
  breakdown: z.record(requirementCategorySchema, categoryBreakdownSchema),
  requirements: z.array(evaluatedRequirementSchema).min(1),
  skillGroups: z.object({
    matched: z.array(z.string()),
    partial: z.array(z.string()),
    notEvidenced: z.array(z.string()),
  }),
  strengths: z.array(z.string()),
  weaknesses: z.array(z.string()),
  suggestions: z.array(evaluatedSuggestionSchema),
  disclaimer: z.string().min(1),
  metadata: analysisMetadataSchema,
});
export type AnalysisReport = z.infer<typeof analysisReportSchema>;

export const analysisStageSchema = z.enum([
  "idle",
  "validating",
  "requesting",
  "receiving",
  "validating_results",
  "calculating_score",
  "completed",
  "failed",
  "cancelled",
]);
export type AnalysisStage = z.infer<typeof analysisStageSchema>;

export const analysisErrorCodeSchema = z.enum([
  "ai_disabled",
  "missing_credentials",
  "invalid_credentials",
  "unsupported_model",
  "invalid_request",
  "too_large",
  "content_type",
  "insufficient_input",
  "insufficient_requirements",
  "rate_limited",
  "quota_exceeded",
  "provider_unavailable",
  "timeout",
  "cancelled",
  "safety_blocked",
  "invalid_output",
]);
export type AnalysisErrorCode = z.infer<typeof analysisErrorCodeSchema>;

export const analysisErrorPayloadSchema = z.object({
  code: analysisErrorCodeSchema,
  message: z.string().min(1),
  retryable: z.boolean(),
});
export type AnalysisErrorPayload = z.infer<typeof analysisErrorPayloadSchema>;

export const analysisStreamEventSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("progress"),
    stage: z.enum([
      "validating",
      "requesting",
      "receiving",
      "validating_results",
      "calculating_score",
    ]),
  }),
  z.object({
    type: z.literal("complete"),
    report: analysisReportSchema,
  }),
  z.object({
    type: z.literal("error"),
    error: analysisErrorPayloadSchema,
  }),
]);
export type AnalysisStreamEvent = z.infer<typeof analysisStreamEventSchema>;
