import type {
  AiAnalysisOutput,
  AiRequirement,
  AiSuggestion,
  CategoryBreakdown,
  EvaluatedRequirement,
  EvaluatedSuggestion,
  RequirementCategory,
  RequirementPriority,
  RequirementStatus,
} from "@/schemas/analysis";

export const CATEGORY_ORDER: readonly RequirementCategory[] = [
  "skills",
  "experience",
  "keywords",
  "qualifications",
] as const;

export const CATEGORY_WEIGHTS: Record<RequirementCategory, number> = {
  skills: 0.4,
  experience: 0.3,
  keywords: 0.2,
  qualifications: 0.1,
};

export const DEFAULT_PRIORITY_WEIGHTS: Record<RequirementPriority, number> = {
  required: 2,
  preferred: 1,
};

export const MATCH_STATUS_VALUES: Record<RequirementStatus, number> = {
  matched: 1,
  partial: 0.5,
  not_evidenced: 0,
};

export type ScoringConfig = {
  categoryWeights?: Record<RequirementCategory, number>;
  priorityWeights?: Record<RequirementPriority, number>;
};

export class ScoringError extends Error {
  constructor(
    public code: "insufficient_requirements" | "invalid_output",
    message: string,
  ) {
    super(message);
    this.name = "ScoringError";
  }
}

/**
 * Normalizes text for deterministic substring comparison without mutating
 * semantic characters such as C++, C#, or Node.js.
 */
export function normalizeForEvidence(value: string): string {
  return value
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\u2018\u2019\u201c\u201d]/g, "'")
    .replace(/[\u2010-\u2015]/g, "-")
    .replace(/^[\s•*\-]+/gm, "")
    .replace(/[^\p{L}\p{N}+#./-]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeRequirementKey(name: string): string {
  return name
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}+#.-]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function clampScore(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(100, Math.max(0, value));
}

export function evidenceOccursInSource(
  quote: string | null | undefined,
  normalizedSource: string,
): boolean {
  if (!quote) return false;
  const candidate = normalizeForEvidence(quote).replace(/[./-]+$/, "");
  if (candidate.length < 2 || !/[\p{L}\p{N}]/u.test(candidate)) return false;
  return includesWhole(normalizedSource, candidate);
}

// Scripts written without spaces have no word boundary to check.
const UNSPACED = /[\p{sc=Han}\p{sc=Hiragana}\p{sc=Katakana}\p{sc=Thai}]/u;
const WORD = /[\p{L}\p{N}]/u;

/** Substring match on whole words, so "java" is not found in "javascript". */
function includesWhole(source: string, candidate: string): boolean {
  const joins = (inner: string, outer: string, extra = "") =>
    outer !== "" &&
    WORD.test(inner) &&
    !UNSPACED.test(inner) &&
    ((WORD.test(outer) && !UNSPACED.test(outer)) || extra.includes(outer));
  for (
    let at = source.indexOf(candidate);
    at !== -1;
    at = source.indexOf(candidate, at + 1)
  ) {
    const end = at + candidate.length;
    if (
      !joins(candidate[0], source.charAt(at - 1)) &&
      !joins(candidate[candidate.length - 1], source.charAt(end), "+#")
    )
      return true;
  }
  return false;
}

const ALIASES: Record<string, string> = {
  js: "javascript",
  ts: "typescript",
  k8s: "kubernetes",
  golang: "go",
};
const FILLER = new Set(
  "a an and or of in the to for with using strong experience knowledge skills proficiency development programming".split(
    " ",
  ),
);
// One-word names that other wording can legitimately demonstrate.
const GENERIC_SKILLS = new Set(
  "testing databases database cloud devops backend frontend scripting debugging containers analytics design automation security networking".split(
    " ",
  ),
);

function skillTokens(value: string): string[] {
  return normalizeForEvidence(value)
    .split(/[\s/]+/)
    .map((token) => token.replace(/^[.-]+|[.-]+$/g, ""))
    .map((token) => ALIASES[token] ?? token.replace(/\.?js$/, ""))
    .filter((token) => token && !FILLER.has(token));
}

/**
 * Checks that a quote mentions a specific named skill. Broad skills such as
 * "Version control" are left to the model because "Git" can demonstrate them.
 */
function quoteNamesSkill(name: string, quote: string): boolean {
  const wanted = skillTokens(name);
  const specific =
    (wanted.length === 1 && !GENERIC_SKILLS.has(wanted[0])) ||
    /\S[A-Z0-9+#]|\s[A-Z]/.test(name.trim());
  if (!wanted.length || !specific) return true;
  const found = skillTokens(quote);
  const initials = (tokens: string[]) => tokens.map((t) => t[0]).join("");
  const isAcronym = (token: string, tokens: string[]) =>
    /^[a-z]{2,5}$/.test(token) && initials(tokens).includes(token);
  return (
    wanted.some(
      (a) =>
        isAcronym(a, found) ||
        found.some(
          (b) =>
            a === b ||
            a + "s" === b ||
            b + "s" === a ||
            (Math.min(a.length, b.length) >= 5 &&
              (a.startsWith(b) || b.startsWith(a))),
        ),
    ) || found.some((b) => isAcronym(b, wanted))
  );
}

/**
 * Verifies every matched/partial requirement quote against the normalized
 * source resume. Unsupported claims are downgraded to `not_evidenced`.
 */
export function verifyRequirementEvidence(
  requirements: AiRequirement[],
  sourceText: string,
): EvaluatedRequirement[] {
  const normalizedSource = normalizeForEvidence(sourceText);

  return requirements.map((req) => {
    if (req.status === "not_evidenced") {
      return {
        ...req,
        evidence: null,
        evidenceVerified: true,
      };
    }

    const verified = evidenceOccursInSource(req.evidence, normalizedSource);
    if (!verified) {
      return {
        ...req,
        status: "not_evidenced",
        evidence: null,
        reason:
          "Quoted evidence was not found in the source resume; marked as not evidenced.",
        evidenceVerified: false,
      };
    }

    const evidence = req.evidence?.trim() || null;
    if (
      req.category === "skills" &&
      req.status === "matched" &&
      !quoteNamesSkill(req.name, evidence ?? "") &&
      !evidenceOccursInSource(req.name, normalizedSource)
    ) {
      return {
        ...req,
        status: "partial",
        evidence,
        reason:
          "The quoted text does not name this skill, so it counts as partial evidence.",
        evidenceVerified: true,
      };
    }

    return { ...req, evidence, evidenceVerified: true };
  });
}

// Results, scale and seniority that a wording change alone cannot establish.
const CLAIM_TERMS =
  /\b(?:improv|increas|reduc|decreas|boost|enhanc|accelerat|optimi[sz]|streamlin|maximi[sz]|minimi[sz]|driv|ensur|result|efficien|velocity|productivity|scalab|robust|seamless|high-performance|spearhead|led\b|lead|expert|integral)/g;

/**
 * Returns true when a rewrite adds a number, a named term or an outcome claim.
 * Numbers and names may come from anywhere in the resume. Outcomes must be in
 * the line being rewritten. This is a conservative filter, not proof of truth.
 */
export function addsUnsupportedClaim(
  original: string,
  improved: string,
  normalizedSource: string,
): boolean {
  const numbers = (value: string) =>
    (value.match(/\d+(?:[.,]\d+)*/g) ?? []).map((n) => n.replace(/,/g, ""));
  const known = new Set([...numbers(original), ...numbers(normalizedSource)]);
  if (numbers(improved).some((n) => !known.has(n))) return true;

  const line = normalizeForEvidence(original);
  const claims = normalizeForEvidence(improved).match(CLAIM_TERMS) ?? [];
  const existing = new Set<string>(line.match(CLAIM_TERMS) ?? []);
  if (claims.some((term) => !existing.has(term))) return true;

  // Capitalised words inside a sentence are usually tools, employers or awards.
  const names = improved.match(/(?<=[\p{L}\p{N},)] )\p{Lu}[\p{L}\p{N}+#.]*/gu);
  return (names ?? []).some((name) => {
    const term = normalizeForEvidence(name).replace(/[./-]+$/, "");
    return (
      term.length > 1 && !normalizedSource.includes(term.replace(/s$/, ""))
    );
  });
}

/**
 * Verifies suggestion `original` snippets against the normalized source resume.
 * Removes entries that are not grounded there or whose rewrite adds claims.
 */
export function verifySuggestions(
  suggestions: AiSuggestion[],
  sourceText: string,
): EvaluatedSuggestion[] {
  const normalizedSource = normalizeForEvidence(sourceText);
  const verified: EvaluatedSuggestion[] = [];

  for (const suggestion of suggestions) {
    if (
      !evidenceOccursInSource(suggestion.original, normalizedSource) ||
      addsUnsupportedClaim(
        suggestion.original,
        suggestion.improved,
        normalizedSource,
      )
    ) {
      continue;
    }
    verified.push({
      ...suggestion,
      originalVerified: true,
    });
  }

  return verified;
}

const STATUS_RANK: Record<RequirementStatus, number> = {
  matched: 3,
  partial: 2,
  not_evidenced: 1,
};

const PRIORITY_RANK: Record<RequirementPriority, number> = {
  required: 2,
  preferred: 1,
};

function choosePreferredEntry(
  existing: EvaluatedRequirement,
  incoming: EvaluatedRequirement,
): EvaluatedRequirement {
  const priorityDiff =
    PRIORITY_RANK[incoming.priority] - PRIORITY_RANK[existing.priority];
  if (priorityDiff !== 0) {
    return priorityDiff > 0 ? incoming : existing;
  }
  const statusDiff =
    STATUS_RANK[incoming.status] - STATUS_RANK[existing.status];
  if (statusDiff !== 0) {
    return statusDiff > 0 ? incoming : existing;
  }
  return existing;
}

/**
 * Deduplicates equivalent requirements within each category and avoids
 * counting identical skill/keyword entries across categories.
 */
export function deduplicateRequirements(
  requirements: EvaluatedRequirement[],
): EvaluatedRequirement[] {
  const byCategoryAndKey = new Map<string, EvaluatedRequirement>();

  for (const req of requirements) {
    const key = normalizeRequirementKey(req.name);
    if (!key) continue;
    const composite = `${req.category}:${key}`;
    const existing = byCategoryAndKey.get(composite);
    if (!existing) {
      byCategoryAndKey.set(composite, req);
    } else {
      byCategoryAndKey.set(composite, choosePreferredEntry(existing, req));
    }
  }

  // Avoid double-counting the same requirement in both `skills` and `keywords`.
  const skillKeys = new Set<string>();
  for (const req of byCategoryAndKey.values()) {
    if (req.category === "skills") {
      skillKeys.add(normalizeRequirementKey(req.name));
    }
  }

  const deduped: EvaluatedRequirement[] = [];
  for (const req of byCategoryAndKey.values()) {
    if (
      req.category === "keywords" &&
      skillKeys.has(normalizeRequirementKey(req.name))
    ) {
      continue;
    }
    deduped.push(req);
  }

  return deduped;
}

export function buildSkillGroups(requirements: EvaluatedRequirement[]) {
  const skills = requirements.filter((r) => r.category === "skills");
  return {
    matched: skills.filter((r) => r.status === "matched").map((r) => r.name),
    partial: skills.filter((r) => r.status === "partial").map((r) => r.name),
    notEvidenced: skills
      .filter((r) => r.status === "not_evidenced")
      .map((r) => r.name),
  };
}

export type ScoreResult = {
  matchScore: number;
  rawScore: number;
  breakdown: Record<RequirementCategory, CategoryBreakdown>;
};

/**
 * Calculates deterministic category scores and overall compatibility score.
 * Intermediate calculations remain unrounded; only `matchScore` is rounded.
 */
export function calculateDeterministicScore(
  requirements: EvaluatedRequirement[],
  config?: ScoringConfig,
): ScoreResult {
  if (requirements.length === 0) {
    throw new ScoringError(
      "insufficient_requirements",
      "No meaningful job requirements could be identified from the job description.",
    );
  }

  const categoryWeights = config?.categoryWeights ?? CATEGORY_WEIGHTS;
  const priorityWeights = config?.priorityWeights ?? DEFAULT_PRIORITY_WEIGHTS;

  const grouped: Record<RequirementCategory, EvaluatedRequirement[]> = {
    skills: [],
    experience: [],
    keywords: [],
    qualifications: [],
  };

  for (const req of requirements) {
    grouped[req.category].push(req);
  }

  const rawCategoryScores: Record<RequirementCategory, number | null> = {
    skills: null,
    experience: null,
    keywords: null,
    qualifications: null,
  };

  let applicableBaseWeightSum = 0;

  for (const category of CATEGORY_ORDER) {
    const items = grouped[category];
    const baseWeight = categoryWeights[category];
    if (items.length === 0 || baseWeight <= 0) {
      rawCategoryScores[category] = null;
      continue;
    }

    let earned = 0;
    let possible = 0;

    for (const item of items) {
      const weight = priorityWeights[item.priority];
      if (!Number.isFinite(weight) || weight <= 0) continue;
      earned += weight * MATCH_STATUS_VALUES[item.status];
      possible += weight;
    }

    if (possible <= 0) {
      rawCategoryScores[category] = null;
      continue;
    }

    rawCategoryScores[category] = clampScore((earned / possible) * 100);
    applicableBaseWeightSum += baseWeight;
  }

  if (applicableBaseWeightSum <= 0) {
    throw new ScoringError(
      "insufficient_requirements",
      "No weighted job requirements could be scored.",
    );
  }

  const breakdown = {} as Record<RequirementCategory, CategoryBreakdown>;
  let rawTotal = 0;

  for (const category of CATEGORY_ORDER) {
    const items = grouped[category];
    const score = rawCategoryScores[category];
    const baseWeight = categoryWeights[category];
    const applicable = score !== null;
    const appliedWeight = applicable ? baseWeight / applicableBaseWeightSum : 0;

    if (applicable) {
      rawTotal += score * appliedWeight;
    }

    breakdown[category] = {
      score,
      applicable,
      baseWeight,
      appliedWeight,
      counts: {
        matched: items.filter((i) => i.status === "matched").length,
        partial: items.filter((i) => i.status === "partial").length,
        notEvidenced: items.filter((i) => i.status === "not_evidenced").length,
      },
    };
  }

  const boundedRaw = clampScore(rawTotal);

  return {
    rawScore: boundedRaw,
    matchScore: Math.round(boundedRaw),
    breakdown,
  };
}

export function evaluateAndScoreAnalysis(
  aiOutput: AiAnalysisOutput,
  normalizedResumeSource: string,
  config?: ScoringConfig,
) {
  const verifiedRequirements = verifyRequirementEvidence(
    aiOutput.requirements,
    normalizedResumeSource,
  );
  const requirements = deduplicateRequirements(verifiedRequirements);
  const score = calculateDeterministicScore(requirements, config);
  const suggestions = verifySuggestions(
    aiOutput.suggestions,
    normalizedResumeSource,
  );
  const skillGroups = buildSkillGroups(requirements);

  return {
    requirements,
    suggestions,
    skillGroups,
    ...score,
  };
}
