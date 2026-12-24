import { expect, type Page } from "@playwright/test";
import type {
  AnalysisReport,
  AnalysisStreamEvent,
} from "../../src/schemas/analysis";
import { openUpload } from "./upload";

const analysisEndpoint = "/api/v1/analysis";

export const mockReport: AnalysisReport = {
  jobTitle: "Senior Product Designer",
  summary:
    "Strong alignment across TypeScript and design systems, with formal GraphQL and certification evidence not present.",
  matchScore: 72,
  rawScore: 72.22,
  breakdown: {
    skills: {
      score: 62.5,
      applicable: true,
      baseWeight: 0.4,
      appliedWeight: 0.4444,
      counts: { matched: 1, partial: 1, notEvidenced: 1 },
    },
    experience: {
      score: 75,
      applicable: true,
      baseWeight: 0.3,
      appliedWeight: 0.3333,
      counts: { matched: 1, partial: 1, notEvidenced: 0 },
    },
    keywords: {
      score: 100,
      applicable: true,
      baseWeight: 0.2,
      appliedWeight: 0.2222,
      counts: { matched: 1, partial: 0, notEvidenced: 0 },
    },
    qualifications: {
      score: null,
      applicable: false,
      baseWeight: 0.1,
      appliedWeight: 0,
      counts: { matched: 0, partial: 0, notEvidenced: 0 },
    },
  },
  requirements: [
    {
      id: "r1",
      category: "skills",
      name: "TypeScript",
      priority: "required",
      status: "matched",
      evidence: "Skills: TypeScript and design systems",
      reason: "Directly evidenced in resume skills.",
      evidenceVerified: true,
    },
    {
      id: "r2",
      category: "skills",
      name: "GraphQL",
      priority: "required",
      status: "not_evidenced",
      evidence: null,
      reason: "GraphQL was not mentioned in the extracted resume text.",
      evidenceVerified: true,
    },
    {
      id: "r3",
      category: "skills",
      name: "Figma Tokens",
      priority: "preferred",
      status: "partial",
      evidence: "TypeScript and design systems",
      reason: "Design systems work aligns with token governance.",
      evidenceVerified: true,
    },
    {
      id: "r4",
      category: "experience",
      name: "Design system architecture",
      priority: "required",
      status: "partial",
      evidence: "TypeScript and design systems",
      reason: "Design systems listed, though team scale is not specified.",
      evidenceVerified: true,
    },
    {
      id: "r5",
      category: "keywords",
      name: "Accessibility",
      priority: "preferred",
      status: "matched",
      evidence: "Sample Product Designer",
      reason: "Relevant product design alignment.",
      evidenceVerified: true,
    },
  ],
  skillGroups: {
    matched: ["TypeScript"],
    partial: ["Figma Tokens"],
    notEvidenced: ["GraphQL"],
  },
  strengths: ["TypeScript and design systems experience"],
  weaknesses: ["GraphQL not evidenced in extracted text"],
  suggestions: [
    {
      section: "Summary",
      original: "Sample Product Designer",
      improved:
        "Product Designer specializing in TypeScript and design systems",
      reason: "Surfaces core design-engineering focus immediately.",
      originalVerified: true,
    },
    {
      section: "Skills",
      original: "Skills: TypeScript and design systems",
      improved: "Core Skills: TypeScript, Design Systems, Component Libraries",
      reason: "Improves scannability without adding unverified claims.",
      originalVerified: true,
    },
  ],
  disclaimer:
    "Compatibility estimate based on provided text evidence, not an official ATS score or hiring probability.",
  metadata: {
    analysisId: "mock-analysis-phase4",
    timestamp: "2026-12-09T12:00:00.000Z",
    model: "gemini-3.1-flash-lite-preview",
    promptVersion: "1.0.0",
    scoringVersion: "1.0.0",
    durationMs: 420,
    tokenUsage: { inputTokens: 120, outputTokens: 80, totalTokens: 200 },
  },
};

export function encodeSse(events: AnalysisStreamEvent[]): string {
  return events
    .map((event) => `event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`)
    .join("");
}

export async function runMockedAnalysis(
  page: Page,
  report: AnalysisReport = mockReport,
  expectCacheHit = false,
) {
  await openUpload(page);
  await page
    .locator("input[type=file]")
    .setInputFiles("tests/fixtures/resume.pdf");
  await expect(
    page.getByRole("button", { name: "Preview extracted text" }),
  ).toBeVisible({ timeout: 15000 });
  await page
    .getByRole("textbox", { name: "Job description" })
    .fill("Seeking a Senior Product Designer with TypeScript and GraphQL.");

  let requestCount = 0;
  let releaseStream!: () => void;
  const gate = new Promise<void>((r) => {
    releaseStream = r;
  });

  await page.route(analysisEndpoint, async (route) => {
    requestCount++;
    if (!expectCacheHit) await gate;
    await route.fulfill({
      status: 200,
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-store",
      },
      body: encodeSse([
        { type: "progress", stage: "validating" },
        { type: "progress", stage: "requesting" },
        { type: "progress", stage: "receiving" },
        { type: "progress", stage: "validating_results" },
        { type: "progress", stage: "calculating_score" },
        { type: "complete", report },
      ]),
    });
  });

  const analyzeBtn = page.getByRole("button", { name: "Analyse resume" });
  await analyzeBtn.click();
  await expect(
    page.getByText("Confirm external processing before analysing."),
  ).toBeVisible();
  expect(requestCount).toBe(0);

  await page.getByLabel(/Send the contact-masked resume text/).check();
  await analyzeBtn.click();

  if (!expectCacheHit) {
    await expect(
      page.getByRole("button", { name: /Checking saved analyses|Analysing/ }),
    ).toBeVisible();
    await expect.poll(() => requestCount).toBe(1);
    releaseStream();
  }
  await page.waitForURL("**/dashboard/results");
  await expect(
    page.getByRole("heading", { name: report.jobTitle, level: 1 }),
  ).toBeVisible();
  if (expectCacheHit) expect(requestCount).toBe(0);
  await page.unroute(analysisEndpoint);
}
