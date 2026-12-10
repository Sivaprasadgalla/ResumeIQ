import { beforeEach, describe, expect, it } from "vitest";
import {
  classifyCompatibility,
  copyPlainText,
  deriveAnalysisCounts,
  filterRequirements,
  formatAllImprovementsForCopy,
  getBreakdownRows,
  getDistributionChartData,
  getSuggestionKey,
  getSuggestionSections,
  hasActiveSkillFilters,
  INITIAL_SKILL_FILTERS,
  prioritizeRequirements,
} from "@/features/analysis/selectors";
import type { AnalysisReport } from "@/schemas/analysis";
import { useWorkspaceStore } from "@/stores/workspace-store";

const fixtureReport: AnalysisReport = {
  jobTitle: "Staff Frontend Engineer",
  summary: "Strong React and TypeScript background with gaps in GraphQL.",
  matchScore: 76,
  rawScore: 75.5,
  breakdown: {
    skills: {
      score: 62.5,
      applicable: true,
      baseWeight: 0.4,
      appliedWeight: 0.4444,
      counts: { matched: 1, partial: 1, notEvidenced: 1 },
    },
    experience: {
      score: 100,
      applicable: true,
      baseWeight: 0.3,
      appliedWeight: 0.3333,
      counts: { matched: 1, partial: 0, notEvidenced: 0 },
    },
    keywords: {
      score: 50,
      applicable: true,
      baseWeight: 0.2,
      appliedWeight: 0.2222,
      counts: { matched: 0, partial: 1, notEvidenced: 0 },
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
      evidence: "Built strict TypeScript web apps",
      reason: "Directly evidenced.",
      evidenceVerified: true,
    },
    {
      id: "r2",
      category: "skills",
      name: "GraphQL",
      priority: "required",
      status: "not_evidenced",
      evidence: null,
      reason: "Not mentioned in resume.",
      evidenceVerified: true,
    },
    {
      id: "r3",
      category: "skills",
      name: "Tailwind CSS",
      priority: "preferred",
      status: "partial",
      evidence: "Styled design tokens",
      reason: "CSS token experience is adjacent.",
      evidenceVerified: true,
    },
    {
      id: "r4",
      category: "experience",
      name: "Mentoring",
      priority: "preferred",
      status: "matched",
      evidence: "Mentored 3 engineers",
      reason: "Direct mentoring evidence.",
      evidenceVerified: true,
    },
    {
      id: "r5",
      category: "keywords",
      name: "WCAG 2.2",
      priority: "required",
      status: "partial",
      evidence: "Accessible UI",
      reason: "Accessibility mentioned without version.",
      evidenceVerified: true,
    },
  ],
  skillGroups: {
    matched: ["TypeScript"],
    partial: ["Tailwind CSS"],
    notEvidenced: ["GraphQL"],
  },
  strengths: ["Strict TypeScript engineering"],
  weaknesses: ["GraphQL not evidenced"],
  suggestions: [
    {
      section: "Summary",
      original: "Built strict TypeScript web apps",
      improved: "Architected strict TypeScript and accessible React web apps",
      reason: "Highlights accessibility alongside TypeScript.",
      originalVerified: true,
    },
    {
      section: "Experience",
      original: "Mentored 3 engineers",
      improved: "Mentored 3 frontend engineers on testing and accessibility",
      reason: "Connects mentoring to requested quality practices.",
      originalVerified: true,
    },
  ],
  disclaimer:
    "Compatibility estimate based on provided text evidence, not an official ATS score or hiring probability.",
  metadata: {
    analysisId: "fixture-1",
    timestamp: "2026-12-09T12:00:00.000Z",
    model: "gemini-3.1-flash-lite-preview",
    promptVersion: "1.0.0",
    scoringVersion: "1.0.0",
    durationMs: 1200,
  },
};

describe("Phase 4 selectors and data transformation", () => {
  it("derives consistent counts, chart slices, classifications, and non-applicable categories", () => {
    const counts = deriveAnalysisCounts(fixtureReport);
    expect(counts.skills).toEqual({
      matched: 1,
      partial: 1,
      notEvidenced: 1,
      total: 3,
    });
    expect(counts.requirements).toEqual({
      total: 5,
      matched: 2,
      partial: 2,
      notEvidenced: 1,
      required: 3,
      preferred: 2,
    });
    expect(counts.suggestions).toBe(2);

    const chart = getDistributionChartData(fixtureReport);
    expect(chart.total).toBe(3);
    expect(chart.slices.reduce((sum, s) => sum + s.value, 0)).toBe(
      counts.skills.total,
    );

    const rows = getBreakdownRows(fixtureReport);
    const qual = rows.find((r) => r.category === "qualifications");
    expect(qual?.applicable).toBe(false);
    expect(qual?.score).toBeNull();
    expect(qual?.appliedWeightPct).toBe(0);

    expect(classifyCompatibility(85).label).toBe("Strong alignment");
    expect(classifyCompatibility(76).label).toBe("Moderate alignment");
    expect(classifyCompatibility(45).label).toBe("Partial alignment");
    expect(classifyCompatibility(20).label).toBe("Limited alignment");
  });

  it("handles empty skills and empty suggestions without broken chart totals", () => {
    const emptySkillsReport: AnalysisReport = {
      ...fixtureReport,
      skillGroups: { matched: [], partial: [], notEvidenced: [] },
      suggestions: [],
    };
    const chart = getDistributionChartData(emptySkillsReport);
    expect(chart.total).toBe(0);
    expect(getSuggestionSections(emptySkillsReport.suggestions)).toEqual([]);
  });

  it("prioritizes required not-evidenced gaps and filters by query, status, priority, and category", () => {
    const prioritized = prioritizeRequirements(fixtureReport.requirements);
    expect(prioritized[0].name).toBe("GraphQL");
    expect(prioritized[0].status).toBe("not_evidenced");

    expect(
      filterRequirements(fixtureReport.requirements, {
        ...INITIAL_SKILL_FILTERS,
        status: "partial",
      }).map((r) => r.name),
    ).toEqual(["WCAG 2.2", "Tailwind CSS"]);

    expect(
      filterRequirements(fixtureReport.requirements, {
        ...INITIAL_SKILL_FILTERS,
        priority: "required",
        category: "skills",
      }).map((r) => r.name),
    ).toEqual(["GraphQL", "TypeScript"]);

    expect(
      filterRequirements(fixtureReport.requirements, {
        ...INITIAL_SKILL_FILTERS,
        query: "experience",
      }).map((r) => r.name),
    ).toEqual(["Mentoring"]);

    expect(hasActiveSkillFilters(INITIAL_SKILL_FILTERS)).toBe(false);
    expect(
      hasActiveSkillFilters({ ...INITIAL_SKILL_FILTERS, query: "ts" }),
    ).toBe(true);
  });

  it("formats optimizer bulk text and handles clipboard success and failure", async () => {
    const bulk = formatAllImprovementsForCopy(fixtureReport.suggestions);
    expect(bulk).toContain("1. [Summary]");
    expect(bulk).toContain("2. [Experience]");
    expect(getSuggestionSections(fixtureReport.suggestions)).toEqual([
      "Summary",
      "Experience",
    ]);

    let copiedValue = "";
    const ok = await copyPlainText("Improved bullet", async (val) => {
      copiedValue = val;
    });
    expect(ok).toEqual({ ok: true });
    expect(copiedValue).toBe("Improved bullet");

    const failed = await copyPlainText("Improved bullet", async () => {
      throw new Error("Permission denied");
    });
    expect(failed.ok).toBe(false);

    const unavailable = await copyPlainText("Improved bullet");
    expect(unavailable.ok).toBe(false);
  });
});

describe("Phase 4 Zustand workspace lifecycle", () => {
  beforeEach(() => {
    useWorkspaceStore.getState().resetWorkspace();
  });

  it("manages report, filters, reviewed suggestions, and resets on new analysis or clear", () => {
    const store = useWorkspaceStore.getState();
    store.setAnalysisReport(fixtureReport);
    expect(useWorkspaceStore.getState().analysisReport?.jobTitle).toBe(
      "Staff Frontend Engineer",
    );

    const key = getSuggestionKey(fixtureReport.suggestions[0], 0);
    store.toggleReviewedSuggestion(key);
    expect(useWorkspaceStore.getState().reviewedSuggestions).toEqual([key]);

    store.setSkillFilters({ query: "GraphQL", status: "not_evidenced" });
    expect(useWorkspaceStore.getState().skillFilters.query).toBe("GraphQL");

    // Completing a new analysis resets previous filters and review state.
    store.setAnalysisReport({
      ...fixtureReport,
      metadata: { ...fixtureReport.metadata, analysisId: "fixture-2" },
    });
    expect(useWorkspaceStore.getState().reviewedSuggestions).toEqual([]);
    expect(useWorkspaceStore.getState().skillFilters).toEqual(
      INITIAL_SKILL_FILTERS,
    );

    store.clearAnalysis();
    expect(useWorkspaceStore.getState().analysisReport).toBeNull();
  });
});
