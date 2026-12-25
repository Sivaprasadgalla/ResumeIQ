import { afterEach, describe, expect, it, vi } from "vitest";
import sitemap from "@/app/sitemap";
import { thinkingOptions } from "@/lib/ai/config";
import { fitModelOutput } from "@/lib/ai/model-output";
import { getGoogleAnalysisModels } from "@/lib/ai/models";
import supportedModels from "@/lib/ai/supported-models.json";
import { redactContacts } from "@/lib/pdf/text";
import {
  evidenceOccursInSource,
  normalizeForEvidence,
  verifyRequirementEvidence,
  verifySuggestions,
} from "@/lib/scoring/engine";
import { aiAnalysisSchema } from "@/schemas/analysis";

afterEach(() => vi.unstubAllEnvs());

const skill = (name: string, evidence: string) => ({
  id: name,
  category: "skills" as const,
  name,
  priority: "required" as const,
  status: "matched" as const,
  evidence,
  reason: "Stated.",
});

describe("contact masking", () => {
  it.each([
    "+91 98765 43210",
    "+91-9876543210",
    "+91 987 654 3210",
    "98765 43210",
    "098765-43210",
    "9876543210",
    "+44 20 7946 0958",
    "+1 (202) 555-0147",
    "(202) 555-0147",
  ])("masks %s", (phone) => {
    expect(redactContacts(`Pune | ${phone} | 2019 - 2023`)).toBe(
      "Pune | [phone] | 2019 - 2023",
    );
  });
  it.each([
    "2018-2020 2021",
    "2015 - 2019 2020 - 2024",
    "C++ 2019 2020 2021",
    "Grew revenue by 1,200,000 in 2024",
  ])("keeps %s", (text) => {
    expect(redactContacts(text)).toBe(text);
  });
});

describe("evidence checks", () => {
  it("matches whole words only", () => {
    const source = normalizeForEvidence("JavaScript, C++, Node.js and Jest");
    for (const quote of ["Java", "Script", "Jes"])
      expect(evidenceOccursInSource(quote, source)).toBe(false);
    for (const quote of ["JavaScript", "C++", "Node.js", "Jest."])
      expect(evidenceOccursInSource(quote, source)).toBe(true);
    expect(
      evidenceOccursInSource("前端", normalizeForEvidence("负责前端开发")),
    ).toBe(true);
  });
  it("counts an unrelated quote for a named skill as partial", () => {
    const source =
      "Built dashboards. Deployed on Amazon Web Services. Used Git, NodeJS and Postgres daily.";
    const statuses = verifyRequirementEvidence(
      [
        skill("Kubernetes", "Built dashboards"),
        skill("AWS", "Deployed on Amazon Web Services"),
        skill("Node.js", "Used Git, NodeJS and Postgres"),
        skill("PostgreSQL", "Used Git, NodeJS and Postgres"),
        skill("Version control", "Used Git"),
      ],
      source,
    ).map((item) => item.status);
    expect(statuses).toEqual([
      "partial",
      "matched",
      "matched",
      "matched",
      "matched",
    ]);
  });
});

describe("misquoted evidence", () => {
  const source =
    "Frontend: React.js, Next.js, JavaScript\n● Built stores with Node.js and MongoDB.";
  const check = (name: string, quote: string) =>
    verifyRequirementEvidence([skill(name, quote)], source)[0];
  it("uses the resume line that names the skill", () => {
    expect(check("Next.js", "React.js and Next.js")).toMatchObject({
      status: "matched",
      evidence: "Frontend: React.js, Next.js, JavaScript",
      evidenceVerified: true,
    });
    expect(check("MongoDB", "Node.js, MongoDB")).toMatchObject({
      status: "matched",
      evidence: "Built stores with Node.js and MongoDB.",
    });
    expect(check("React", "React and Next")).toMatchObject({
      status: "matched",
    });
  });
  it.each(["Java", "Kubernetes", "SQL", "Next.js testing"])(
    "still rejects %s",
    (name) => {
      expect(check(name, "Five years of " + name)).toMatchObject({
        status: "not_evidenced",
        evidence: null,
      });
    },
  );
});

describe("rewrite checks", () => {
  const source =
    "Frontend engineer with 4 years of experience.\nWorked with designers on a shared component library.\nReduced load time by 20% using React.";
  const kept = (original: string, improved: string) =>
    verifySuggestions(
      [{ section: "Experience", original, improved, reason: "Clearer." }],
      source,
    ).length === 1;
  const line = "Worked with designers on a shared component library.";
  it.each([
    "Collaborated with designers to build a shared component library, improving UI consistency and development velocity.",
    "Collaborated with 12 designers on a shared component library.",
    "Collaborated with designers on a shared Kubernetes component library.",
    "Led designers on a shared component library.",
    "Mentored designers on a shared component library.",
  ])("drops: %s", (improved) => expect(kept(line, improved)).toBe(false));
  it("keeps faithful rewrites and claims the line already makes", () => {
    expect(
      kept(line, "Partnered with designers on a shared component library."),
    ).toBe(true);
    expect(
      kept(
        "Reduced load time by 20% using React.",
        "Used React to reduce load time by 20%.",
      ),
    ).toBe(true);
  });
});

describe("model configuration and output", () => {
  it("shortens long fields instead of rejecting the report", () => {
    const quote = "word ".repeat(150).trim();
    const fitted = fitModelOutput({
      jobTitle: "Engineer",
      summary: "s".repeat(1300),
      requirements: [
        { ...skill("React", quote), reason: "r".repeat(500) },
        skill(" ", "x"),
      ],
      strengths: Array(15).fill("Clear"),
      weaknesses: [""],
      suggestions: [
        {
          section: "",
          original: "a",
          improved: "b".repeat(601),
          reason: "c",
        },
      ],
    });
    const parsed = aiAnalysisSchema.parse(fitted);
    expect(parsed.requirements).toHaveLength(1);
    expect(quote.startsWith(parsed.requirements[0].evidence ?? "-")).toBe(true);
    expect(parsed.suggestions).toHaveLength(0);
    expect(parsed.strengths).toHaveLength(12);
  });
  it("can route every model accepted by the configuration check", () => {
    vi.stubEnv("GOOGLE_GENERATIVE_AI_API_KEY", "fixture");
    vi.stubEnv("GEMINI_FREE_TIER_ALLOWLIST", "");
    for (const id of supportedModels) {
      vi.stubEnv("GEMINI_MODEL", id);
      expect(getGoogleAnalysisModels("letter").map((m) => m.id)).toEqual([id]);
    }
    expect(
      thinkingOptions("gemini-3.8-flash").google.thinkingConfig.thinkingLevel,
    ).toBe("low");
  });
  it("uses the Vercel production host when SITE_URL is unset", () => {
    vi.stubEnv("SITE_URL", "");
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "resumeiq.example");
    vi.stubEnv("VERCEL_ENV", "preview");
    expect(sitemap()).toEqual([]);
    vi.stubEnv("VERCEL_ENV", "production");
    expect(sitemap()[1].url).toBe("https://resumeiq.example/privacy");
  });
});
