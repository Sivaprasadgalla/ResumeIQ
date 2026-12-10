import { z } from "zod";
export const MAX_PDF_BYTES = 4 * 1024 * 1024;
export const MAX_JOB_CHARS = 15000;
export const MAX_RESUME_CHARS = 30000;
export const jobSchema = z
  .string()
  .max(MAX_JOB_CHARS, "Shorten the job description to 15,000 characters.")
  .trim()
  .min(1, "Paste the job description before continuing.");
export const textSchema = z
  .string()
  .max(MAX_RESUME_CHARS)
  .refine((v) => /[\p{L}\p{N}]/u.test(v));
export const parsedSchema = z.object({
  text: textSchema,
  redactedText: z.string(),
  pageCount: z.number().int().positive(),
  characterCount: z.number().int().positive(),
  warnings: z.array(z.string()),
});
export const parseFailureSchema = z.object({
  error: z.object({ code: z.string(), message: z.string() }),
});
export type ParsedResume = z.infer<typeof parsedSchema>;
export type AnalysisInputs = { resumeText: string; jobDescription: string };
export function prepareInputs(
  resume: ParsedResume,
  job: string,
): AnalysisInputs {
  return {
    resumeText: resume.redactedText,
    jobDescription: jobSchema.parse(job),
  };
}
const allowedPdfTypes = new Set([
  "",
  "application/pdf",
  "application/x-pdf",
  "application/octet-stream",
]);
export async function pdfIssue(file: File) {
  if (!/\.pdf$/i.test(file.name) || !allowedPdfTypes.has(file.type))
    return { status: 415, message: "Choose a PDF file ending in .pdf." };
  if (!file.size)
    return {
      status: 400,
      message: "This file is empty. Choose a PDF with content.",
    };
  if (file.size > MAX_PDF_BYTES)
    return {
      status: 413,
      message: "This PDF exceeds 4 MB. Choose a smaller file.",
    };
  try {
    if ((await file.slice(0, 5).text()) !== "%PDF-")
      return {
        status: 415,
        message:
          "This file lacks a PDF header. Export your resume as a PDF and try again.",
      };
  } catch {
    return {
      status: 400,
      message: "This file could not be read. Choose it again.",
    };
  }
  return null;
}
export async function validatePdf(file: File) {
  return (await pdfIssue(file))?.message ?? "";
}
export function validateJob(value: string) {
  const result = jobSchema.safeParse(value);
  return result.success ? "" : result.error.issues[0].message;
}
export function formatSize(bytes: number) {
  return bytes >= 1024 * 1024
    ? (bytes / (1024 * 1024)).toFixed(1) + " MB"
    : Math.max(1, Math.ceil(bytes / 1024)) + " KB";
}
