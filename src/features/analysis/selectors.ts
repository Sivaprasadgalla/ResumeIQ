import type {
  AnalysisReport,
  EvaluatedRequirement,
  EvaluatedSuggestion,
  RequirementCategory,
  RequirementPriority,
  RequirementStatus,
} from "@/schemas/analysis";

export type SkillFilterState = {
  query: string;
  status: RequirementStatus | "all";
  priority: RequirementPriority | "all";
  category: RequirementCategory | "all";
};

export const INITIAL_SKILL_FILTERS: SkillFilterState = {
  query: "",
  status: "all",
  priority: "all",
  category: "all",
};

export const CATEGORY_META: Record<
  RequirementCategory,
  { label: string; shortLabel: string; weightLabel: string }
> = {
  skills: {
    label: "Technical skills",
    shortLabel: "Skills",
    weightLabel: "40%",
  },
  experience: {
    label: "Experience relevance",
    shortLabel: "Experience",
    weightLabel: "30%",
  },
  keywords: {
    label: "Keyword alignment",
    shortLabel: "Keywords",
    weightLabel: "20%",
  },
  qualifications: {
    label: "Qualifications",
    shortLabel: "Qualifications",
    weightLabel: "10%",
  },
};

export function classifyCompatibility(score: number): {
  label: string;
  detail: string;
} {
  if (score >= 80) {
    return {
      label: "Strong alignment",
      detail: "Most required and preferred criteria are evidenced.",
    };
  }
  if (score >= 60) {
    return {
      label: "Moderate alignment",
      detail: "Core requirements are evidenced with some gaps to clarify.",
    };
  }
  if (score >= 40) {
    return {
      label: "Partial alignment",
      detail: "Several key requirements lack explicit resume evidence.",
    };
  }
  return {
    label: "Limited alignment",
    detail: "Few target requirements are evidenced in the provided resume.",
  };
}

export function formatAnalysisTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "Just now";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

/**
 * Derives consistent skill-category and overall requirement counts from
 * a validated Phase 3 AnalysisReport without mutating or recalculating scores.
 */
export function deriveAnalysisCounts(report: AnalysisReport) {
  const skillMatched = report.skillGroups.matched.length;
  const skillPartial = report.skillGroups.partial.length;
  const skillNotEvidenced = report.skillGroups.notEvidenced.length;
  const totalSkills = skillMatched + skillPartial + skillNotEvidenced;

  let reqMatched = 0;
  let reqPartial = 0;
  let reqNotEvidenced = 0;
  let reqRequired = 0;
  let reqPreferred = 0;

  for (const req of report.requirements) {
    if (req.status === "matched") reqMatched += 1;
    else if (req.status === "partial") reqPartial += 1;
    else reqNotEvidenced += 1;

    if (req.priority === "required") reqRequired += 1;
    else reqPreferred += 1;
  }

  return {
    skills: {
      matched: skillMatched,
      partial: skillPartial,
      notEvidenced: skillNotEvidenced,
      total: totalSkills,
    },
    requirements: {
      total: report.requirements.length,
      matched: reqMatched,
      partial: reqPartial,
      notEvidenced: reqNotEvidenced,
      required: reqRequired,
      preferred: reqPreferred,
    },
    suggestions: report.suggestions.length,
  };
}

export function getDistributionChartData(report: AnalysisReport) {
  const counts = deriveAnalysisCounts(report).skills;
  return {
    total: counts.total,
    slices: [
      {
        name: "Matched",
        value: counts.matched,
        fill: "var(--matched)",
      },
      {
        name: "Partial",
        value: counts.partial,
        fill: "var(--partial)",
      },
      {
        name: "Not evidenced",
        value: counts.notEvidenced,
        fill: "var(--missing)",
      },
    ],
  };
}

export function getBreakdownRows(report: AnalysisReport) {
  return (["skills", "experience", "keywords", "qualifications"] as const).map(
    (category) => {
      const entry = report.breakdown[category];
      return {
        category,
        label: CATEGORY_META[category].shortLabel,
        fullLabel: CATEGORY_META[category].label,
        score: entry.score,
        applicable: entry.applicable,
        baseWeightPct: Math.round(entry.baseWeight * 100),
        appliedWeightPct: Math.round(entry.appliedWeight * 100),
        counts: entry.counts,
      };
    },
  );
}

const GAP_STATUS_ORDER: Record<RequirementStatus, number> = {
  not_evidenced: 0,
  partial: 1,
  matched: 2,
};

const GAP_PRIORITY_ORDER: Record<RequirementPriority, number> = {
  required: 0,
  preferred: 1,
};

/**
 * Sorts requirements to surface required gaps ("Not evidenced") first,
 * followed by preferred gaps, partial matches, and matched items.
 */
export function prioritizeRequirements(
  requirements: EvaluatedRequirement[],
): EvaluatedRequirement[] {
  return [...requirements].sort((a, b) => {
    const statusDiff = GAP_STATUS_ORDER[a.status] - GAP_STATUS_ORDER[b.status];
    if (statusDiff !== 0) return statusDiff;
    const priorityDiff =
      GAP_PRIORITY_ORDER[a.priority] - GAP_PRIORITY_ORDER[b.priority];
    if (priorityDiff !== 0) return priorityDiff;
    return a.name.localeCompare(b.name);
  });
}

export function filterRequirements(
  requirements: EvaluatedRequirement[],
  filters: SkillFilterState,
): EvaluatedRequirement[] {
  const q = filters.query.trim().toLowerCase();
  const sorted = prioritizeRequirements(requirements);

  return sorted.filter((req) => {
    if (filters.status !== "all" && req.status !== filters.status) {
      return false;
    }
    if (filters.priority !== "all" && req.priority !== filters.priority) {
      return false;
    }
    if (filters.category !== "all" && req.category !== filters.category) {
      return false;
    }
    if (q) {
      const catLabel = CATEGORY_META[req.category].label.toLowerCase();
      const haystack = `${req.name} ${req.category} ${catLabel}`.toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
}

export function hasActiveSkillFilters(filters: SkillFilterState): boolean {
  return (
    filters.query.trim().length > 0 ||
    filters.status !== "all" ||
    filters.priority !== "all" ||
    filters.category !== "all"
  );
}

export function getSuggestionKey(
  suggestion: EvaluatedSuggestion,
  index: number,
): string {
  return `${index}:${suggestion.section}`;
}

export function getSuggestionSections(
  suggestions: EvaluatedSuggestion[],
): string[] {
  const seen = new Set<string>();
  for (const s of suggestions) {
    seen.add(s.section);
  }
  return Array.from(seen);
}

export function formatAllImprovementsForCopy(
  suggestions: EvaluatedSuggestion[],
): string {
  return suggestions
    .map(
      (s, i) =>
        `${i + 1}. [${s.section}]\nOriginal: ${s.original}\nImproved: ${s.improved}\nWhy: ${s.reason}`,
    )
    .join("\n\n");
}

export async function copyPlainText(
  text: string,
  writeText?: (value: string) => Promise<void>,
): Promise<{ ok: true } | { ok: false; message: string }> {
  try {
    const writer =
      writeText ??
      (typeof navigator !== "undefined" && navigator.clipboard?.writeText
        ? (v: string) => navigator.clipboard.writeText(v)
        : null);
    if (!writer) {
      return {
        ok: false,
        message:
          "Clipboard access is unavailable here. Select and copy the text manually.",
      };
    }
    await writer(text);
    return { ok: true };
  } catch {
    return {
      ok: false,
      message:
        "Unable to copy automatically. Select and copy the text manually.",
    };
  }
}
