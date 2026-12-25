import type { DocumentDefinition, PdfNode } from "pdfmake/build/pdfmake";
import {
  SECTION_HEADINGS,
  type TailoredResume,
} from "@/schemas/tailored-resume";
import { downloadBlob, safeFilename } from "./documents";

export type ResumeBlock = {
  kind: "name" | "center" | "heading" | "entry" | "meta" | "text" | "bullet";
  text: string;
};

const DETAILED = new Set(["experience", "projects", "education"]);

/**
 * Orders the resume as one column of plain lines with conventional headings.
 * Every export uses this list, so the formats always say the same thing.
 */
export function resumeBlocks(resume: TailoredResume): ResumeBlock[] {
  const blocks: ResumeBlock[] = [];
  const add = (kind: ResumeBlock["kind"], value: string) => {
    const text = value.replace(/\s+/g, " ").trim();
    if (text) blocks.push({ kind, text });
  };
  const heading = (text: string, before: number) => {
    // Skip a heading when nothing was added below it.
    if (blocks.length > before)
      blocks.splice(before, 0, { kind: "heading", text });
  };
  add("name", resume.name);
  add("center", resume.headline);
  add("center", resume.contact);
  let start = blocks.length;
  add("text", resume.summary);
  heading("Summary", start);
  start = blocks.length;
  resume.skills.forEach((line) => add("text", line));
  heading("Skills", start);
  for (const section of resume.sections) {
    start = blocks.length;
    for (const entry of section.entries) {
      const details = [entry.organization, entry.location, entry.dates]
        .map((value) => value.trim())
        .filter(Boolean)
        .join(" | ");
      if (DETAILED.has(section.kind)) {
        add("entry", entry.title || entry.organization);
        add(
          "meta",
          entry.title
            ? details
            : [entry.location, entry.dates].filter(Boolean).join(" | "),
        );
      } else {
        add("text", [entry.title, details].filter(Boolean).join(" | "));
      }
      entry.bullets.forEach((line) => add("bullet", line));
    }
    heading(SECTION_HEADINGS[section.kind], start);
  }
  return blocks;
}

export function resumeText(resume: TailoredResume): string {
  return resumeBlocks(resume)
    .map(({ kind, text }, index) => {
      if (kind === "bullet") return "- " + text;
      const gap = index > 0 && (kind === "heading" || kind === "entry");
      return (
        (gap ? "\n" : "") + (kind === "heading" ? text.toUpperCase() : text)
      );
    })
    .join("\n");
}

export function resumeFilename(
  resume: TailoredResume,
  title: string,
  ext: "txt" | "pdf" | "docx",
) {
  return safeFilename(
    [resume.name, "Resume", title].filter(Boolean).join("-"),
    ext,
    "",
  );
}

export function resumePdfDefinition(
  resume: TailoredResume,
): DocumentDefinition {
  const styles: Record<ResumeBlock["kind"], Omit<PdfNode, "text">> = {
    name: { fontSize: 18, bold: true, alignment: "center" },
    center: { alignment: "center", margin: [0, 2, 0, 0] },
    heading: {
      fontSize: 12,
      bold: true,
      margin: [0, 12, 0, 4],
      headlineLevel: 1,
    },
    entry: { bold: true, margin: [0, 5, 0, 0], headlineLevel: 2 },
    meta: { margin: [0, 0, 0, 2], headlineLevel: 3 },
    text: { margin: [0, 0, 0, 3] },
    bullet: { margin: [0, 0, 0, 2] },
  };
  return {
    pageSize: "A4",
    pageMargins: [48, 42, 48, 42],
    info: { title: [resume.name, "Resume"].filter(Boolean).join(" - ") },
    defaultStyle: { fontSize: 10.5, lineHeight: 1.2, color: "#000000" },
    content: resumeBlocks(resume).map(({ kind, text }) =>
      kind === "bullet"
        ? { ul: [text], ...styles.bullet }
        : { text, ...styles[kind] },
    ),
    // Move a heading that would end a page to the page with its content.
    pageBreakBefore: (node, page) =>
      Boolean(node.headlineLevel) &&
      page.getFollowingNodesOnPage().every((next) => next.headlineLevel),
  };
}

export async function downloadResumePdf(resume: TailoredResume, title: string) {
  const { downloadPdf } = await import("./pdf");
  await downloadPdf(
    resumePdfDefinition(resume),
    resumeFilename(resume, title, "pdf"),
  );
}

export async function resumeDocx(resume: TailoredResume) {
  const { AlignmentType, Document, HeadingLevel, Paragraph, TextRun } =
    await import("docx");
  const run = (text: string, size: number, bold = false) =>
    new TextRun({ text, size, bold, color: "000000", font: "Calibri" });
  const paragraphs = resumeBlocks(resume).map(({ kind, text }) => {
    switch (kind) {
      case "name":
        return new Paragraph({
          alignment: AlignmentType.CENTER,
          children: [run(text, 36, true)],
        });
      case "center":
        return new Paragraph({
          alignment: AlignmentType.CENTER,
          children: [run(text, 22)],
        });
      case "heading":
        return new Paragraph({
          heading: HeadingLevel.HEADING_1,
          keepNext: true,
          spacing: { before: 240, after: 80 },
          children: [run(text, 26, true)],
        });
      case "entry":
        return new Paragraph({
          heading: HeadingLevel.HEADING_2,
          keepNext: true,
          spacing: { before: 120 },
          children: [run(text, 22, true)],
        });
      case "meta":
        return new Paragraph({
          keepNext: true,
          spacing: { after: 40 },
          children: [run(text, 22)],
        });
      case "bullet":
        return new Paragraph({
          bullet: { level: 0 },
          spacing: { after: 40 },
          children: [run(text, 22)],
        });
      default:
        return new Paragraph({
          spacing: { after: 60 },
          children: [run(text, 22)],
        });
    }
  });
  return new Document({
    title: [resume.name, "Resume"].filter(Boolean).join(" - "),
    creator: resume.name || "Applicant",
    lastModifiedBy: resume.name || "Applicant",
    description: "",
    sections: [
      {
        properties: {
          page: {
            size: { width: 11906, height: 16838 },
            margin: { top: 1000, bottom: 1000, left: 1100, right: 1100 },
          },
        },
        children: paragraphs,
      },
    ],
  });
}

export async function downloadResumeDocx(
  resume: TailoredResume,
  title: string,
) {
  const [{ Packer }, file] = await Promise.all([
    import("docx"),
    resumeDocx(resume),
  ]);
  downloadBlob(
    await Packer.toBlob(file),
    resumeFilename(resume, title, "docx"),
  );
}

export function downloadResumeText(resume: TailoredResume, title: string) {
  downloadBlob(
    new Blob([resumeText(resume)], { type: "text/plain;charset=utf-8" }),
    resumeFilename(resume, title, "txt"),
  );
}
