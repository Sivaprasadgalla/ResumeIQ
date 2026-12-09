export const MAX_PDF_BYTES = 4 * 1024 * 1024;
export const MAX_JOB_CHARS = 15000;
export async function validatePdf(file: File) {
  if (
    !/\.pdf$/i.test(file.name) ||
    (file.type && file.type !== "application/pdf")
  )
    return "Choose a PDF file ending in .pdf.";
  if (!file.size) return "This file is empty. Choose a PDF with content.";
  if (file.size > MAX_PDF_BYTES)
    return "This PDF exceeds 4 MB. Choose a smaller file.";
  try {
    const header = await file.slice(0, 5).text();
    if (header !== "%PDF-")
      return "This file lacks a PDF header. Export your résumé as a PDF and try again.";
  } catch {
    return "This file could not be read. Choose it again.";
  }
  return "";
}
export function validateJob(value: string) {
  if (!value.trim()) return "Paste the job description before continuing.";
  if (value.length > MAX_JOB_CHARS)
    return "Shorten the job description to 15,000 characters.";
  return "";
}
export function formatSize(bytes: number) {
  return bytes >= 1024 * 1024
    ? (bytes / (1024 * 1024)).toFixed(1) + " MB"
    : Math.max(1, Math.ceil(bytes / 1024)) + " KB";
}
