import { z } from "zod";
import { analysisRequestSchema } from "./analysis";

export const LETTER_PROMPT_VERSION = "1.1";
export const tones = [
  "Professional",
  "Confident",
  "Conversational",
  "Formal",
] as const;
export const lengths = ["Concise", "Standard", "Detailed"] as const;
export const letterRequest = analysisRequestSchema
  .extend({
    title: z.string().trim().min(1).max(160),
    company: z.string().trim().min(1).max(160),
    manager: z.string().trim().max(120),
    instructions: z.string().trim().max(1000),
    tone: z.enum(tones),
    length: z.enum(lengths),
    evidence: z.array(z.string().trim().min(1).max(500)).max(12),
  })
  .strict();
export type LetterRequest = z.infer<typeof letterRequest>;
export const letterModelOutput = z.object({
  greeting: z.string(),
  paragraphs: z.array(z.string()),
  signOff: z.string(),
  applicantName: z.string().nullable(),
});
export const letterResponse = z.strictObject({
  letter: z.string().trim().min(1).max(9000),
});
