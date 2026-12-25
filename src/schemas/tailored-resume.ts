import { z } from "zod";
import { analysisRequestSchema } from "./analysis";

export const TAILOR_PROMPT_VERSION = "1.1";
export const MAX_NOTES_CHARS = 1500;

/** Conventional headings, which applicant tracking systems recognise. */
export const SECTION_HEADINGS = {
  experience: "Work Experience",
  projects: "Projects",
  education: "Education",
  certifications: "Certifications",
  achievements: "Achievements",
  publications: "Publications",
  volunteering: "Volunteering",
  languages: "Languages",
  other: "Additional Information",
} as const;
export const sectionKindSchema = z.enum([
  "experience",
  "projects",
  "education",
  "certifications",
  "achievements",
  "publications",
  "volunteering",
  "languages",
  "other",
]);
export type SectionKind = z.infer<typeof sectionKindSchema>;

export const tailoredResumeRequest = analysisRequestSchema
  .extend({
    title: z.string().trim().min(1).max(160),
    /** Requirements the analysis did not find in the resume. */
    gaps: z.array(z.string().trim().min(1).max(160)).max(60),
    /** True facts the applicant adds, treated as extra resume text. */
    notes: z.string().trim().max(MAX_NOTES_CHARS),
  })
  .strict();
export type TailoredResumeRequest = z.infer<typeof tailoredResumeRequest>;

// Length limits stay out of the provider schema, as for the analysis output.
export const tailoredModelOutput = z.object({
  applicantName: z.string().nullable(),
  headline: z.string().nullable(),
  location: z.string().nullable(),
  summary: z.string(),
  skills: z.array(z.object({ label: z.string(), items: z.array(z.string()) })),
  sections: z.array(
    z.object({
      kind: sectionKindSchema,
      entries: z.array(
        z.object({
          title: z.string(),
          organization: z.string().nullable(),
          location: z.string().nullable(),
          dates: z.string().nullable(),
          bullets: z.array(
            z.object({
              lines: z.array(z.number()),
              // Naming the requirement first makes small models adapt the line.
              match: z.string().nullable(),
              text: z.string(),
            }),
          ),
        }),
      ),
    }),
  ),
});
export type TailoredModelOutput = z.infer<typeof tailoredModelOutput>;

const text = z.string().max(2000);
export const resumeEntrySchema = z.object({
  title: text,
  organization: text,
  location: text,
  dates: text,
  bullets: z.array(text).max(60),
});
export type ResumeEntry = z.infer<typeof resumeEntrySchema>;
export const tailoredResumeSchema = z.object({
  name: text,
  headline: text,
  contact: text,
  summary: text,
  skills: z.array(text).max(40),
  sections: z
    .array(
      z.object({
        kind: sectionKindSchema,
        entries: z.array(resumeEntrySchema).max(60),
      }),
    )
    .max(12),
});
export type TailoredResume = z.infer<typeof tailoredResumeSchema>;

export const tailoredReviewSchema = z.object({
  /** Accepted rewrites beside the source lines they came from. */
  changes: z.array(z.object({ before: text, after: text })),
  /** Rewrites replaced by the original wording because they added claims. */
  restored: z.number().int().nonnegative(),
  /** Text left out because the resume does not support it. */
  removed: z.array(text),
  /** Facts the applicant should compare with the original. */
  toCheck: z.array(text),
});
export type TailoredReview = z.infer<typeof tailoredReviewSchema>;
export const tailoredResumeResponse = z.object({
  resume: tailoredResumeSchema,
  review: tailoredReviewSchema,
});
export type TailoredResult = z.infer<typeof tailoredResumeResponse>;
