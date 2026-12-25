import { NoOutputGeneratedError } from "ai";
import { describe, expect, it } from "vitest";
import { mapAiError } from "@/lib/ai/errors";
import { overstatesRole } from "@/lib/scoring/claim-terms";
import { findUnsupportedClaims } from "@/features/letter/claims";
import { safeFilename } from "@/features/exports/documents";
import { pdfDefinition } from "@/features/exports/pdf";
import { ANALYSIS_INSTRUCTIONS } from "@/lib/ai/prompts";
import {
  addsUnsupportedClaim,
  findAbsentTerms,
  normalizeForEvidence,
} from "@/lib/scoring/engine";
import { retryMessage } from "@/lib/security/operations";
import { hasUnsavedWork, useWorkspaceStore } from "@/stores/workspace-store";

describe("audit fixes", () => {
  it("rejects a rewrite that turns reviewing into mentoring", () => {
    const line = "Reviewed pull requests from two junior developers.";
    const check = (improved: string) =>
      addsUnsupportedClaim(line, improved, normalizeForEvidence(line));
    expect(
      check(
        "Mentored two junior developers through code reviews and technical guidance.",
      ),
    ).toBe(true);
    expect(check("Reviewed two junior developers' pull requests.")).toBe(false);
  });

  it("accepts RESTful only when the resume names REST", () => {
    const flagged = (line: string) =>
      addsUnsupportedClaim(
        line,
        "Developed RESTful APIs in Java.",
        normalizeForEvidence(line),
      );
    expect(flagged("Developed REST APIs in Java.")).toBe(false);
    expect(flagged("Developed APIs in Java for a restaurant.")).toBe(true);
    const letter = (resume: string) =>
      findUnsupportedClaims("I developed RESTful APIs in Java.", {
        resume,
        job: "",
        names: [],
      });
    expect(letter("Developed REST APIs in Java.")).toEqual([]);
    expect(letter("Developed APIs in Java.")).toHaveLength(1);
  });

  it("keeps the safe rewrites shown to the model", () => {
    const pairs = Array.from(
      ANALYSIS_INSTRUCTIONS.matchAll(/"([^"]+)" to "([^"]+)"/g),
    );
    expect(pairs).toHaveLength(3);
    for (const [, original, improved] of pairs)
      expect(
        addsUnsupportedClaim(
          original,
          improved,
          normalizeForEvidence(original),
        ),
      ).toBe(false);
  });

  it("tells the model to score every gap it reports", () => {
    expect(ANALYSIS_INSTRUCTIONS).toContain(
      'must also be its own entry in "requirements"',
    );
  });

  it("states how long to wait and rounds up", () => {
    expect(retryMessage(20)).toBe("Try again in about a minute.");
    expect(retryMessage(61)).toBe("Try again in about 2 minutes.");
    expect(retryMessage(3600)).toBe("Try again in about 60 minutes.");
    expect(retryMessage(5401)).toBe("Try again in about 2 hours.");
    expect(retryMessage(86400)).toBe("Try again in about 24 hours.");
  });

  it("puts the product name on reports but not on letters", () => {
    const text = (label: string) => {
      const definition = pdfDefinition({
        label,
        title: "Engineer",
        sections: [{ heading: "", lines: ["Dear hiring team"] }],
      });
      return JSON.stringify([definition.content, definition.footer(1, 2)]);
    };
    expect(text("Cover letter")).not.toContain("ResumeIQ");
    expect(text("Cover letter")).toContain("1 / 2");
    expect(text("Compatibility report").match(/ResumeIQ/g)).toHaveLength(2);
    expect(safeFilename("Cover letter-Engineer", "pdf", "")).toBe(
      "Cover-letter-Engineer.pdf",
    );
  });

  it("detects work that a reset would discard", () => {
    const store = useWorkspaceStore;
    store.getState().resetWorkspace();
    expect(hasUnsavedWork(store.getState())).toBe(false);
    store.setState({ jobDescription: "  " });
    expect(hasUnsavedWork(store.getState())).toBe(false);
    store.setState({ draft: "Dear hiring team" });
    expect(hasUnsavedWork(store.getState())).toBe(true);
    store.getState().resetWorkspace();
    store.setState({ jobDescription: "Engineer" });
    expect(hasUnsavedWork(store.getState())).toBe(true);
    store.getState().resetWorkspace();
  });
});

describe("rewrite filter word matching", () => {
  const line = "Built web pages for clients.";
  const adds = (source: string, improved: string, gaps: string[] = []) =>
    addsUnsupportedClaim(
      line,
      improved,
      normalizeForEvidence(`${line} ${source}`),
      findAbsentTerms(`${line} ${source}`, gaps),
    );
  it.each([
    ["JavaScript", "Built web pages in Java for clients."],
    ["Won an award in law", "Built web pages on AWS for clients."],
    ["Google Analytics", "Built web pages in Go for clients."],
    ["", "Built web pages: Kubernetes, for clients."],
  ])("does not read a new tool into %s", (source, improved) =>
    expect(adds(source, improved)).toBe(true),
  );
  it.each([
    ["TypeScript", "Built TypeScript web pages for clients."],
    ["Node.js", "Built web pages with Node for clients."],
    ["Dockerized apps", "Built web pages with Docker for clients."],
    ["API design", "Built web pages and APIs for clients."],
  ])("accepts a close variant of %s", (source, improved) =>
    expect(adds(source, improved)).toBe(false),
  );
  it("catches an unmet requirement at the start of a line", () => {
    const improved = "Kubernetes web pages built for clients.";
    expect(adds("", improved, ["Kubernetes"])).toBe(true);
    expect(adds("Kubernetes", improved, ["Kubernetes"])).toBe(false);
  });
  it("ignores capitalised headings when it looks for job terms", () => {
    expect(findAbsentTerms(line, [], "ABOUT THE ROLE\nUses GraphQL.")).toEqual([
      "graphql",
    ]);
  });
  it("keeps help with a task from becoming sole credit", () => {
    const original = "Helped with migrating pages to React.";
    expect(overstatesRole(original, "Migrated pages to React.")).toBe(true);
    expect(overstatesRole(original, "Assisted in moving pages.")).toBe(false);
  });
  it("reports missing model output as retryable", () => {
    expect(mapAiError(new NoOutputGeneratedError()).code).toBe(
      "invalid_output",
    );
  });
});
