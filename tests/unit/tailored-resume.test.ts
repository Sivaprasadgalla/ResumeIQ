import { Packer } from "docx";
import { MockLanguageModelV4 } from "ai/test";
import { strFromU8, unzipSync } from "fflate";
import { describe, expect, it, vi } from "vitest";
import {
  resumeBlocks,
  resumeDocx,
  resumeFilename,
  resumePdfDefinition,
  resumeText,
} from "@/features/exports/resume";
import {
  findContactDetails,
  findJobTerms,
  findOmittedLines,
  findResumeIssues,
} from "@/features/tailored/review";
import { handleTailoredResume, tailorPrompt } from "@/lib/ai/tailored-resume";
import { normalizeText, redactContacts } from "@/lib/pdf/text";
import { resumeLines, verifyTailoredResume } from "@/lib/resume/verify";
import {
  tailoredResumeRequest,
  tailoredResumeResponse,
  type TailoredModelOutput,
} from "@/schemas/tailored-resume";
import { MODEL_RESUME, SOURCE_RESUME, TARGET_JOB } from "../fixtures/tailored";

const input = {
  resumeText: SOURCE_RESUME,
  jobDescription: TARGET_JOB,
  consent: true as const,
  title: "Senior Frontend Engineer",
  gaps: ["GraphQL", "AWS", "Mentor junior engineers"],
  notes: "",
};
const request = (body: unknown, signal?: AbortSignal) =>
  new Request("http://localhost/api/v1/tailored-resume", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal,
  });
const reply = (output: unknown, finish: "stop" | "length" = "stop") =>
  new MockLanguageModelV4({
    doGenerate: async () => ({
      content: [
        {
          type: "text",
          text: typeof output === "string" ? output : JSON.stringify(output),
        },
      ],
      finishReason: { unified: finish, raw: finish },
      usage: {
        inputTokens: { total: 5, noCache: 5, cacheRead: 0, cacheWrite: 0 },
        outputTokens: { total: 8, text: 8, reasoning: 0 },
      },
      warnings: [],
    }),
  });
const verify = (output: TailoredModelOutput = MODEL_RESUME, notes = "") => {
  const { lines, job } = tailorPrompt(
    tailoredResumeRequest.parse({ ...input, notes }),
  );
  return verifyTailoredResume(output, lines, input.gaps, job);
};

describe("tailored resume checks", () => {
  const { resume, review } = verify();
  const [studio, labs] = resume.sections[0].entries;

  it("keeps faithful rewrites and records what changed", () => {
    expect(studio.bullets[0]).toBe(
      "Built a React and TypeScript analytics dashboard used by 40 support agents.",
    );
    expect(studio.bullets).toContain("Wrote unit tests with Jest.");
    expect(review.changes[0].before).toBe(
      "Built an internal analytics dashboard in React and TypeScript used by 40 support agents.",
    );
  });
  it("restores the original line when a rewrite overstates it", () => {
    expect(studio.bullets).toContain(
      "Helped with migrating pages from jQuery to React.",
    );
    expect(review.restored).toBe(1);
  });
  it("removes skills, claims and bullets the resume does not support", () => {
    expect(resume.skills).toEqual([
      "Frontend: React, TypeScript",
      "Testing: Jest",
    ]);
    expect(resume.summary).toBe(
      "Frontend Engineer who builds React and TypeScript applications.",
    );
    expect(resumeText(resume)).not.toMatch(/GraphQL|AWS|Java\b|Mentor|Senior/);
    expect(review.removed).toEqual(
      expect.arrayContaining([
        "GraphQL",
        "Java",
        "Mentored junior engineers on AWS.",
      ]),
    );
  });
  it("blanks a date or title that differs and asks for a check", () => {
    expect(labs.dates).toBe("");
    expect(resume.headline).toBe("");
    expect(review.toCheck.join()).toContain(
      'The dates for "Junior Developer" did not match',
    );
  });
  it("asks for a check when facts come from different jobs", () => {
    const swapped = structuredClone(MODEL_RESUME);
    swapped.sections[0].entries[1].dates = "Jan 2022 - Present";
    swapped.sections[0].entries[1].organization = "Example University";
    expect(verify(swapped).review.toCheck).toContain(
      "Compare these with your original: Junior Developer, Example University, Jan 2022 - Present.",
    );
  });
  it("restores a line when the rewrite drops its number", () => {
    const vague = structuredClone(MODEL_RESUME);
    vague.sections[0].entries[0].bullets[0].text =
      "Built an analytics dashboard in React used by support agents.";
    expect(verify(vague).resume.sections[0].entries[0].bullets[0]).toContain(
      "40",
    );
  });
  describe("describing words from the job", () => {
    const job =
      "Build responsive, customer-facing and scalable web apps as a full-stack developer.";
    const check = (source: string, text: string, summary = "") => {
      const output = structuredClone(MODEL_RESUME);
      output.summary = summary;
      output.sections = [
        {
          kind: "projects",
          entries: [
            {
              title: "",
              organization: null,
              location: null,
              dates: null,
              bullets: [{ text, match: null, lines: [1] }],
            },
          ],
        },
      ];
      const { resume, review } = verifyTailoredResume(
        output,
        source.split("\n"),
        [],
        job,
      );
      return { line: resume.sections[0].entries[0].bullets[0], resume, review };
    };
    const checkout =
      "Responsible for the checkout page of the online shop, written in React.";

    it.each([
      "Built responsive user interfaces for the online shop checkout page in React.",
      "Built the customer-facing checkout page of the online shop in React.",
      "Built a scalable checkout page for the online shop in React.",
    ])("restores the original for %j", (text) => {
      const { line, review } = check(checkout, text);
      expect(line).toBe(checkout);
      expect(review.restored).toBe(1);
    });
    it.each([
      ["Built REST services in Node.js.", "Designed REST services in Node.js."],
      ["Did weekly releases with the team.", "Managed weekly team releases."],
    ])("restores the original when %j becomes %j", (source, text) => {
      expect(check(source, text).line).toBe(source);
    });
    it("keeps ownership the resume states", () => {
      const text = "Designed and built the hotel booking site.";
      expect(
        check("Did design and build of hotel booking site.", text).line,
      ).toBe(text);
    });
    it("keeps a rewrite that adds no quality", () => {
      const text = "Built the checkout page of the online shop in React.";
      expect(check(checkout, text).line).toBe(text);
    });
    it.each([
      [
        "Made a booking website for a hotel with responsive UI.",
        "Developed a responsive booking website for a hotel.",
      ],
      [
        "Worked on scalability of the hotel booking website.",
        "Built a scalable hotel booking website.",
      ],
      [
        "Full Stack work on the hotel booking website.",
        "Delivered full-stack work on the hotel booking website.",
      ],
    ])("keeps a quality the resume states: %j", (source, text) => {
      expect(check(source, text).line).toBe(text);
    });
    it("removes it from the summary", () => {
      const { resume, review } = check(
        checkout,
        "Built the checkout page of the online shop in React.",
        "Built the online shop checkout. Builds responsive pages in React.",
      );
      expect(resume.summary).toBe("Built the online shop checkout.");
      expect(review.removed).toContain("Builds responsive pages in React.");
    });
  });
  it("accepts a missing skill once the applicant states it", () => {
    const noted = verify(MODEL_RESUME, "Used GraphQL at Example Studio.");
    expect(noted.resume.skills[0]).toContain("GraphQL");
    expect(noted.resume.skills[0]).not.toContain("Java,");
  });
  it("drops a bullet that only repeats its entry", () => {
    const repeated = structuredClone(MODEL_RESUME);
    repeated.sections[1].entries[0].bullets = [
      {
        text: "B.Tech in Computer Science, Example University, 2020",
        match: null,
        lines: [14],
      },
    ];
    expect(verify(repeated).resume.sections[1].entries[0].bullets).toEqual([]);
  });
  it("tidies repeated headings and technology lists", () => {
    const lines = [
      "KEY ACHIEVEMENTS",
      "• Delivered a booking site",
      "Tech Stack: React, PHP",
    ];
    const item = (text: string, line: number) => ({
      lines: [line],
      match: null,
      text,
    });
    const { resume, review } = verifyTailoredResume(
      {
        ...MODEL_RESUME,
        sections: [
          {
            kind: "achievements",
            entries: [
              {
                title: "Key Achievements",
                organization: null,
                location: null,
                dates: null,
                bullets: [
                  item("Delivered a booking site.", 2),
                  item("Technologies: React, PHP.", 3),
                ],
              },
            ],
          },
        ],
      },
      lines,
      [],
      "",
    );
    expect(resume.sections[0].entries[0]).toMatchObject({
      title: "",
      bullets: ["Delivered a booking site", "Technologies: React, PHP"],
    });
    expect(review).toMatchObject({ changes: [], toCheck: [] });
  });
  it("splits text that a PDF extracted as one line", () => {
    const line = "Built dashboards for support teams across the company. ";
    expect(resumeLines(line.repeat(6))).toHaveLength(6);
    expect(resumeLines("Role • Built a dashboard • Fixed bugs")).toEqual([
      "Role",
      "• Built a dashboard",
      "• Fixed bugs",
    ]);
  });
});

describe("tailored resume API", () => {
  it("masks contacts, numbers lines and labels applicant notes", () => {
    const { prompt } = tailorPrompt({
      ...input,
      notes: "Used GraphQL. Call c@example.test",
    });
    expect(prompt).not.toContain("example.test");
    expect(prompt).not.toContain("555-0147");
    expect(prompt).toContain("1: Alex Sample");
    expect(prompt).toContain("(note): Used GraphQL.");
  });
  it("returns a checked resume and logs counts without text", async () => {
    const info = vi.spyOn(console, "info").mockImplementation(() => {});
    const response = await handleTailoredResume(
      request(input),
      reply(MODEL_RESUME),
    );
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    const body = tailoredResumeResponse.parse(await response.json());
    expect(body.resume.name).toBe("Alex Sample");
    const log = JSON.stringify(info.mock.calls);
    expect(log).toContain("rewritesRestored");
    expect(log).not.toMatch(/Alex|Studio|GraphQL/);
    info.mockRestore();
  });
  it.each([
    ["no consent", { consent: false }],
    ["an unknown field", { extra: true }],
    ["long notes", { notes: "x".repeat(1501) }],
    ["no title", { title: " " }],
  ])("rejects %s", async (_, patch) => {
    const response = await handleTailoredResume(
      request({ ...input, ...patch }),
      reply(MODEL_RESUME),
    );
    expect(response.status).toBe(400);
  });
  it("reports truncated, invalid, empty and cancelled output safely", async () => {
    const status = async (model: MockLanguageModelV4, signal?: AbortSignal) => {
      const response = await handleTailoredResume(
        request(input, signal),
        model,
      );
      return [response.status, (await response.json()).error.code];
    };
    expect(await status(reply('{"applicantName":', "length"))).toEqual([
      422,
      "too_large",
    ]);
    expect(await status(reply("not json"))).toEqual([502, "invalid_output"]);
    expect(await status(reply({ ...MODEL_RESUME, sections: [] }))).toEqual([
      502,
      "invalid_output",
    ]);
    expect(await status(reply(MODEL_RESUME), AbortSignal.abort())).toEqual([
      499,
      "cancelled",
    ]);
  });
});

describe("tailored resume review", () => {
  const { resume } = verify();
  it("restores contact details locally from the original text", () => {
    const text = normalizeText(SOURCE_RESUME);
    expect(redactContacts(text)).toContain("[email] | [phone]");
    expect(findContactDetails(text)).toEqual([
      "alex@example.test",
      "(202) 555-0147",
      "linkedin.com/in/alex-sample",
    ]);
  });
  it.each([
    ["Website: www.alexsample.test", ["www.alexsample.test"]],
    ["Portfolio: alex.example/work", ["alex.example/work"]],
    ["Alex\nhttps://alex.example", ["https://alex.example"]],
    ["Alex\nBuilt example.com for a client", []],
  ])("finds a personal site in %j", (text, expected) => {
    expect(findContactDetails(text)).toEqual(expected);
  });
  it("lists a tool dropped from a list and a sentence spread elsewhere", () => {
    const source =
      "Tech Stack: WordPress, PHP, JavaScript\n• Built full-stack applications with API integration";
    const text =
      "Built applications in WordPress and JavaScript\nWorked on API testing\nFull stack integration";
    expect(findOmittedLines(source, text)).toEqual([
      "Tech Stack: WordPress, PHP, JavaScript",
      "• Built full-stack applications with API integration",
    ]);
    expect(
      findOmittedLines(
        source,
        "Built full-stack applications with API integration\nTechnologies: JavaScript, PHP, WordPress",
      ),
    ).toEqual([]);
  });
  it("checks every item of a list without a label", () => {
    const skills =
      "JavaScript, TypeScript, React, Node.js, Express, PostgreSQL, Docker, Git, Jest";
    const grouped =
      "Core: React, TypeScript, JavaScript, Node.js, Express\nData: PostgreSQL, Docker, Git\nTesting: Jest";
    expect(findOmittedLines(skills, grouped)).toEqual([]);
    expect(findOmittedLines(skills, grouped.replace("Docker, ", ""))).toEqual([
      skills,
    ]);
    const languages = "English, Hindi, Marathi";
    expect(findOmittedLines(languages, "English\nHindi\nMarathi")).toEqual([]);
    expect(findOmittedLines(languages, "English")).toEqual([languages]);
    // A reworded job line or sentence still needs only most of its words.
    expect(
      findOmittedLines(
        "Frontend Developer, Leeds, UK",
        "Frontend Developer, Leeds",
      ),
    ).toEqual([]);
  });
  it("lists original lines the new resume leaves out", () => {
    const text = resumeText(resume);
    // The sample output drops JavaScript, Next.js and Git from this list.
    const skills = "Skills: JavaScript, TypeScript, React, Next.js, Jest, Git";
    expect(findOmittedLines(SOURCE_RESUME, text)).toEqual([skills]);
    const without = text.replace(/^.*bugs in customer.*$/m, "");
    expect(findOmittedLines(SOURCE_RESUME, without)).toEqual([
      skills,
      "• Fixed bugs in customer websites.",
    ]);
  });
  it("separates job terms the resume names from the rest", () => {
    const base = {
      id: "1",
      category: "skills" as const,
      priority: "required" as const,
      status: "matched" as const,
      evidence: null,
      reason: "x",
      evidenceVerified: true,
    };
    const named = (name: string) => ({ ...base, name });
    expect(
      findJobTerms(
        [
          named("React"),
          named("Java"),
          named("Jest or Playwright"),
          named("GraphQL"),
          { ...named("Mentoring"), category: "experience" },
          {
            ...named("Bachelor's degree"),
            category: "qualifications",
            evidence: "Example University - B.Tech in Computer Science",
          },
        ],
        resumeText(resume),
      ),
    ).toEqual({
      present: ["React", "Jest or Playwright", "Bachelor's degree"],
      missing: ["Java", "GraphQL"],
    });
  });
  it("finds job terms the resume spells differently", () => {
    const terms = (names: string[], text: string) =>
      findJobTerms(
        names.map((name) => ({
          id: name,
          name,
          category: "skills" as const,
          priority: "required" as const,
          status: "matched" as const,
          evidence: null,
          reason: "x",
          evidenceVerified: true,
        })),
        text,
      );
    expect(
      terms(
        ["REST APIs", "Automated testing", "Testing with Playwright", "Redis"],
        "Built REST services in Node.js.\nWrote unit tests with Jest.",
      ),
    ).toEqual({
      present: ["REST APIs", "Automated testing"],
      missing: ["Testing with Playwright", "Redis"],
    });
    // Other words in the requirement still have to appear.
    expect(
      terms(["React accessibility audits"], "Used React.").missing,
    ).toEqual(["React accessibility audits"]);
    expect(terms(["REST APIs"], "Had a rest day.").missing).toEqual([
      "REST APIs",
    ]);
  });
  it("points out missing contact details and dates", () => {
    expect(findResumeIssues(resume, resumeText(resume))).toEqual([
      "Add an email address.",
      "Add a phone number.",
      'Add dates for "Junior Developer".',
    ]);
  });
});

describe("tailored resume files", () => {
  const { resume } = verify();
  resume.contact = "alex@example.test | (202) 555-0147";
  const words = resumeBlocks(resume).map((block) => block.text);

  it("uses standard headings and omits empty ones", () => {
    const headings = resumeBlocks({ ...resume, skills: ["", " "] })
      .filter((block) => block.kind === "heading")
      .map((block) => block.text);
    expect(headings).toEqual(["Summary", "Work Experience", "Education"]);
  });
  it("writes every line to a one-column Word file in order", async () => {
    const files = unzipSync(
      new Uint8Array(await Packer.toArrayBuffer(await resumeDocx(resume))),
    );
    const xml = strFromU8(files["word/document.xml"]);
    const text = Array.from(xml.matchAll(/<w:t[^>]*>([^<]*)<\/w:t>/g), (m) =>
      m[1].replace(/&amp;/g, "&"),
    );
    expect(text).toEqual(words);
    expect(xml).not.toMatch(/<w:tbl>|<w:drawing>|<w:txbxContent>/);
    expect(xml).toContain('w:val="Heading1"');
    expect(strFromU8(files["docProps/core.xml"])).not.toContain("ResumeIQ");
  });
  it("keeps the product name out of the PDF and the filenames", () => {
    expect(JSON.stringify(resumePdfDefinition(resume))).not.toContain(
      "ResumeIQ",
    );
    expect(resumeFilename(resume, "Engineer (UI/UX)", "docx")).toBe(
      "Alex-Sample-Resume-Engineer-UI-UX.docx",
    );
  });
});
