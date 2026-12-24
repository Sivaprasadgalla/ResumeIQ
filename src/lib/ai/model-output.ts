import type { z } from "zod";
import type { aiModelOutputSchema } from "@/schemas/analysis";

type ModelOutput = z.infer<typeof aiModelOutputSchema>;

function clip(value: string, max: number, marker = "…") {
  const text = value.trim();
  if (text.length <= max) return text;
  const cut = text.slice(0, max - marker.length);
  const space = cut.lastIndexOf(" ");
  return (space > max / 2 ? cut.slice(0, space) : cut).trimEnd() + marker;
}

/**
 * The provider schema cannot express length limits. Shorten overlong prose and
 * drop unusable entries so one long field does not discard a whole report.
 * `aiAnalysisSchema` still validates the result.
 */
export function fitModelOutput(output: ModelOutput): ModelOutput {
  const list = (items: string[]) =>
    items
      .map((item) => clip(item, 300))
      .filter(Boolean)
      .slice(0, 12);
  return {
    jobTitle: clip(output.jobTitle, 160),
    summary: clip(output.summary, 1200),
    requirements: output.requirements
      .filter((item) => item.name.trim())
      .slice(0, 60)
      .map((item, index) => ({
        ...item,
        id: item.id.trim().slice(0, 64) || `req-${index + 1}`,
        name: clip(item.name, 160),
        // No marker: evidence must remain an exact excerpt of the source.
        evidence: item.evidence === null ? null : clip(item.evidence, 500, ""),
        reason: clip(item.reason, 400) || "No explanation was returned.",
      })),
    strengths: list(output.strengths),
    weaknesses: list(output.weaknesses),
    // A shortened rewrite would be misleading, so omit it instead.
    suggestions: output.suggestions
      .filter((item) =>
        [item.original, item.improved].every(
          (text) => text.trim() && text.trim().length <= 600,
        ),
      )
      .slice(0, 12)
      .map((item) => ({
        ...item,
        section: clip(item.section, 100) || "Resume",
        reason: clip(item.reason, 400) || "Clarifies the original wording.",
      })),
  };
}
