import type { DocumentDefinition } from "pdfmake/build/pdfmake";
import type { ExportDocument } from "./documents";
import { safeFilename } from "./documents";
/** Employers may see a letter, so only reports carry the product name. */
export function pdfDefinition(doc: ExportDocument) {
  const letter = doc.label === "Cover letter";
  const content = [
    ...(letter
      ? []
      : [
          {
            text: "ResumeIQ",
            fontSize: 12,
            bold: true,
            color: "#345339",
            margin: [0, 0, 0, 8],
          },
        ]),
    { text: doc.label, fontSize: 10, color: "#526456", margin: [0, 0, 0, 8] },
    { text: doc.title, fontSize: 22, bold: true, margin: [0, 0, 0, 18] },
    ...doc.sections.flatMap((s) => [
      ...(s.heading
        ? [{ text: s.heading, fontSize: 13, bold: true, margin: [0, 10, 0, 6] }]
        : []),
      ...(s.lines.length ? s.lines : ["None reported."]).map((line) => ({
        text: line,
        preserveLeadingSpaces: true,
        preserveTrailingSpaces: true,
        margin: [0, 0, 0, 6],
      })),
    ]),
  ];
  return {
    pageSize: "A4" as const,
    pageMargins: [48, 48, 48, 54],
    defaultStyle: {
      fontSize: letter ? 11 : 10,
      lineHeight: 1.3,
      color: "#202b24",
    },
    content,
    footer: (page: number, total: number) => ({
      text: (letter ? "" : "ResumeIQ   ·   ") + page + " / " + total,
      alignment: "right",
      fontSize: 9,
      color: "#526456",
      margin: [0, 12, 48, 0],
    }),
  };
}
export async function downloadPdf(
  definition: DocumentDefinition,
  filename: string,
) {
  const [{ default: pdf }, { default: fonts }] = await Promise.all([
    import("pdfmake/build/pdfmake"),
    import("pdfmake/build/vfs_fonts"),
  ]);
  pdf.addVirtualFileSystem(fonts);
  await pdf.createPdf(definition).download(filename);
}
export function exportPdf(doc: ExportDocument) {
  return downloadPdf(
    pdfDefinition(doc),
    safeFilename(
      doc.label + "-" + doc.title,
      "pdf",
      doc.label === "Cover letter" ? "" : undefined,
    ),
  );
}
