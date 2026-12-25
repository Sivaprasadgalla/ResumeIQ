import type { AnalysisReport } from "@/schemas/analysis";
export function safeFilename(
  title: string,
  ext: "txt" | "pdf" | "docx",
  prefix = "ResumeIQ-",
) {
  const stem = title
    .normalize("NFKC")
    .replace(/[^\p{L}\p{N}_-]+/gu, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
  return prefix + (stem || "document") + "." + ext;
}
export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.download = filename;
  link.href = url;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
/** Employers may see a letter, so its file carries no product name. */
export function downloadLetterText(value: string, title: string) {
  downloadBlob(
    new Blob([value], { type: "text/plain;charset=utf-8" }),
    safeFilename("Cover-letter-" + title, "txt", ""),
  );
}
type Section = { heading: string; lines: string[] };
export type ExportDocument = {
  title: string;
  label: string;
  sections: Section[];
};
export function reportDocument(r: AnalysisReport): ExportDocument {
  return {
    title: r.jobTitle,
    label: "Compatibility report",
    sections: [
      {
        heading: r.matchScore + "% compatibility",
        lines: [new Date(r.metadata.timestamp).toLocaleDateString(), r.summary],
      },
      {
        heading: "Compatibility breakdown",
        lines: Object.entries(r.breakdown).map(
          ([key, b]) =>
            key +
            " · " +
            (b.score === null
              ? "Inapplicable"
              : Math.round(b.score) + "% match") +
            " · " +
            Math.round(b.appliedWeight * 100) +
            "% applied weight",
        ),
      },
      {
        heading: "Skill distribution",
        lines: [
          r.skillGroups.matched.length +
            " matched · " +
            r.skillGroups.partial.length +
            " partial · " +
            r.skillGroups.notEvidenced.length +
            " not evidenced",
        ],
      },
      ...(["required", "preferred"] as const).map((priority) => ({
        heading:
          priority === "required"
            ? "Required requirements"
            : "Preferred requirements",
        lines: r.requirements
          .filter((q) => q.priority === priority)
          .map((q) =>
            [
              q.name + " · " + q.status.replace("_", " "),
              q.reason,
              q.evidenceVerified ? q.evidence : null,
            ]
              .filter(Boolean)
              .join("\n"),
          ),
      })),
      { heading: "Strengths", lines: r.strengths },
      { heading: "Areas for improvement", lines: r.weaknesses },
      {
        heading: "Resume optimization",
        lines: r.suggestions.map((s) =>
          [s.section, s.original, s.improved, s.reason].join("\n"),
        ),
      },
      {
        heading: "Scoring methodology",
        lines: [
          "Required requirements carry twice the weight of preferred requirements. Matches earn full credit and partial matches earn half. Inapplicable categories redistribute their weight proportionally.",
          r.disclaimer,
        ],
      },
    ],
  };
}
