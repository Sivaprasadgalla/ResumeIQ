import { describe, it, expect } from "vitest";
import { MockLanguageModelV4 } from "ai/test";
import { letterRequest, letterResponse } from "@/schemas/letter";
import { composeLetter, handleLetter, letterPrompt } from "@/lib/ai/letter";
import { safeFilename } from "@/features/exports/documents";
const input = {
  resumeText: "Built dashboards for teams. Email a@example.test",
  jobDescription: "Engineer at b@example.test",
  title: "Engineer",
  company: "Example",
  manager: "",
  instructions: "",
  length: "Standard",
  tone: "Formal",
  evidence: ["Built dashboards", "Invented claim"],
  consent: true,
};
const request = (body: unknown, signal?: AbortSignal) =>
  new Request("http://localhost/api/v1/cover-letter", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal,
  });
describe("Letter generation", () => {
  it("requires bounded settings, known fields and explicit consent", () => {
    expect(letterRequest.safeParse(input).success).toBe(true);
    for (const patch of [
      { consent: false },
      { tone: "extra" },
      { instructions: "x".repeat(1001) },
      { company: " " },
      { extra: true },
    ])
      expect(letterRequest.safeParse({ ...input, ...patch }).success).toBe(
        false,
      );
    expect(letterResponse.safeParse({ letter: "  " }).success).toBe(false);
  });
  it("masks contacts in source and preferences and excludes ungrounded excerpts", () => {
    const prompt = letterPrompt(
      letterRequest.parse({ ...input, instructions: "contact c@example.test" }),
    );
    expect(prompt).not.toContain("@example.test");
    expect(prompt).not.toContain("Invented claim");
    expect(prompt).toContain("Built dashboards");
  });
  it("returns validated output or safe provider error", async () => {
    const model = new MockLanguageModelV4({
      doGenerate: async () => ({
        content: [
          {
            type: "text",
            text: JSON.stringify({
              greeting: "Dear hiring team,",
              paragraphs: ["I build\ndashboards.", "Thank you."],
              signOff: "Sincerely,",
              applicantName: "Invented Person",
            }),
          },
        ],
        finishReason: { unified: "stop", raw: "stop" },
        usage: {
          inputTokens: { total: 5, noCache: 5, cacheRead: 0, cacheWrite: 0 },
          outputTokens: { total: 8, text: 8, reasoning: 0 },
        },
        warnings: [],
      }),
    });
    const response = await handleLetter(request(input), model);
    expect(response.status).toBe(200);
    // Paragraph breaks are assembled, and a name absent from the resume is omitted.
    expect(await response.json()).toEqual({
      letter:
        "Dear hiring team,\n\nI build dashboards.\n\nThank you.\n\nSincerely,",
    });
    const bad = new MockLanguageModelV4({
      doGenerate: async () => {
        throw new Error("secret internal detail");
      },
    });
    const failed = await handleLetter(request(input), bad);
    expect(failed.status).toBe(503);
    expect(await failed.text()).not.toContain("internal detail");
  });
  it("signs with the resume name and rejects an empty body", () => {
    const output = {
      greeting: "Dear Sam",
      paragraphs: ["One.", " "],
      signOff: "",
      applicantName: "Alex Sample",
    };
    expect(composeLetter(output, "ALEX  Sample\nEngineer")).toBe(
      "Dear Sam,\n\nOne.\n\nSincerely,\nAlex Sample",
    );
    expect(composeLetter({ ...output, paragraphs: [] }, "Alex")).toBe("");
  });
  it("honours cancellation and validation before generation", async () => {
    const model = new MockLanguageModelV4();
    expect(
      (await handleLetter(request(input, AbortSignal.abort()), model)).status,
    ).toBe(499);
    expect(
      (await handleLetter(request({ ...input, consent: false }), model)).status,
    ).toBe(400);
  });
  it("names downloads safely", () => {
    expect(safeFilename("../Role: A/B", "pdf")).toBe("ResumeIQ-Role-A-B.pdf");
    expect(safeFilename("...", "txt")).toBe("ResumeIQ-document.txt");
  });
});
