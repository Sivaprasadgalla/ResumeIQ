import { describe, expect, it } from "vitest";
import {
  completeRequirements,
  findJobRequirements,
  findTerms,
} from "@/lib/scoring/job-terms";
import { evaluateAndScoreAnalysis } from "@/lib/scoring/engine";
import type { EvaluatedRequirement } from "@/schemas/analysis";

const JOB = `Full Stack Developer (React / Next.js)
Required Skills
- Strong JavaScript, TypeScript and React
- State management such as Redux or Zustand
- PostgreSQL or MongoDB
- Model data in PostgreSQL and MongoDB
- Authentication and web security basics
Preferred Skills
Knowledge of Docker and GitHub Actions
- Jest, Vitest or Cypress
Education
- Git workflows`;
const RESUME = "Skills: React.js, Next.js, JavaScript, MongoDB, Git";
const item = (
  name: string,
  status: EvaluatedRequirement["status"],
  patch: Partial<EvaluatedRequirement> = {},
): EvaluatedRequirement => ({
  id: name,
  category: "skills",
  name,
  priority: "required",
  status,
  evidence: status === "matched" ? RESUME : null,
  reason: "From the model.",
  evidenceVerified: true,
  ...patch,
});
const terms = (line: string) => findTerms(line).map(({ name }) => name);

describe("job terms", () => {
  it("reads spellings, long names and capitalisation", () => {
    expect(terms("ReactJS, React Native, NodeJS and Postgres")).toEqual([
      "React",
      "React Native",
      "Node.js",
      "PostgreSQL",
    ]);
    expect(terms("JavaScript, C++ and CI/CD pipelines")).toEqual([
      "JavaScript",
      "C++",
      "CI/CD pipelines",
    ]);
    expect(
      terms("Express your ideas, react quickly, and take the rest").filter(
        (name) => name !== "Express.js",
      ),
    ).toEqual([]);
  });
  it("groups alternatives and separates optional sections", () => {
    const found = findJobRequirements(JOB).map(
      ({ names, priority }) => names.join("|") + ":" + priority,
    );
    expect(found).toEqual([
      "Redux|Zustand:required",
      "PostgreSQL|MongoDB:required",
      "Jest|Vitest|Cypress:preferred",
      "React:required",
      "Next.js:required",
      "JavaScript:required",
      "TypeScript:required",
      "Authentication and authorization:required",
      "Web security:required",
      "Docker:preferred",
      "GitHub Actions:preferred",
      "Git:required",
    ]);
  });
  it("ignores tools the job says it does not need", () => {
    expect(findJobRequirements("- No PHP experience required")).toEqual([]);
  });
  it("adds skipped requirements and merges alternatives", () => {
    const list = completeRequirements(
      [
        item("React", "matched"),
        item("MongoDB", "matched"),
        item("PostgreSQL", "not_evidenced"),
        item("Implement authentication", "not_evidenced", {
          category: "experience",
        }),
      ],
      JOB,
      RESUME,
    );
    const status = Object.fromEntries(list.map((r) => [r.name, r.status]));
    expect(status).toEqual({
      React: "matched",
      "Implement authentication": "not_evidenced",
      "Redux or Zustand": "not_evidenced",
      "PostgreSQL or MongoDB": "matched",
      "Jest, Vitest or Cypress": "not_evidenced",
      "Next.js": "matched",
      JavaScript: "matched",
      TypeScript: "not_evidenced",
      "Web security": "not_evidenced",
      Docker: "not_evidenced",
      "GitHub Actions": "not_evidenced",
      Git: "matched",
    });
    expect(list.find((r) => r.name === "Next.js")?.evidence).toBe(RESUME);
  });
  it("files a practice the same way whichever category the model picks", () => {
    const score = (category: "experience" | "keywords") =>
      evaluateAndScoreAnalysis(
        {
          jobTitle: "Developer",
          summary: "Fits.",
          requirements: [
            item("3+ years of web development", "matched", {
              category: "experience",
            }),
            item("Agile team participation", "not_evidenced", { category }),
          ],
          strengths: [],
          weaknesses: [],
          suggestions: [],
        },
        RESUME,
        undefined,
        "- Work in an Agile team",
      ).matchScore;
    expect(score("experience")).toBe(score("keywords"));
  });
  it("leaves complete lists and other professions unchanged", () => {
    const nurse = [item("Wound care", "matched")];
    expect(
      completeRequirements(nurse, "Registered nurse. Wound care.", "Nurse"),
    ).toEqual(nurse);
    const wide = [item("AWS (S3, EC2, Lambda)", "not_evidenced")];
    expect(
      completeRequirements(wide, "- AWS such as S3, EC2 or Lambda", ""),
    ).toEqual(wide);
  });
  it("lowers a score that skipped requirements had raised", () => {
    const output = {
      jobTitle: "Developer",
      summary: "Fits.",
      requirements: [item("React", "matched")],
      strengths: [],
      weaknesses: [],
      suggestions: [],
    };
    const score = (job?: string) =>
      evaluateAndScoreAnalysis(output, RESUME, undefined, job).matchScore;
    expect(score()).toBe(100);
    expect(score("- React\n- Docker")).toBe(50);
  });
});
