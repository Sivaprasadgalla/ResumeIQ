import { parentPort, workerData } from "node:worker_threads";
import { getDocumentProxy } from "unpdf";
const DATES_ONLY =
  /^(?=.*(?:19|20)\d{2})(?:(?:19|20)\d{2}|\d{1,2}[/.]|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?|present|current|now|to|[\s()–—-])+$/i;
/**
 * Some PDFs store right-aligned dates away from the job they belong to. Move
 * such a line back when exactly one other line shares its baseline.
 */
function attachDates(lines) {
  const moved = new Set();
  lines.forEach((line, index) => {
    if (!DATES_ONLY.test(line.text.trim())) return;
    const beside = lines.filter(
      (other, at) =>
        other.y !== null &&
        line.y !== null &&
        Math.abs(other.y - line.y) <= 2 &&
        Math.abs(at - index) > 1 &&
        other.text.trim() &&
        !DATES_ONLY.test(other.text.trim()),
    );
    if (beside.length !== 1) return;
    beside[0].text = beside[0].text.trimEnd() + " " + line.text.trim();
    moved.add(line);
  });
  return lines.filter((line) => !moved.has(line));
}
/**
 * True when an item starts where the previous one ended. Joined letters such as
 * "fi" are stored separately, and a space there would split the word.
 */
function touches(previous, item) {
  if (!previous || previous.transform[1] || item.transform[1]) return false;
  const gap = item.transform[4] - (previous.transform[4] + previous.width);
  return (
    Math.abs(item.transform[5] - previous.transform[5]) < 1 &&
    Math.abs(gap) <= item.height * 0.1
  );
}
async function extract() {
  const { bytes, maxChars, maxPages } = workerData;
  // PDF.js may recover a truncated document and return incomplete text.
  const tail = Buffer.from(bytes).subarray(-1024).toString("latin1");
  if (!/%%EOF[\x00\t\n\f\r ]*$/.test(tail)) return { code: "unreadable" };
  const pdf = await getDocumentProxy(new Uint8Array(bytes), {
    stopAtErrors: true,
    isEvalSupported: false,
    disableFontFace: true,
    useSystemFonts: false,
    useWasm: false,
    verbosity: 0,
  });
  try {
    if (pdf.numPages > maxPages) return { code: "page_limit" };
    const pages = [];
    let length = 0;
    for (let index = 1; index <= pdf.numPages; index++) {
      const page = await pdf.getPage(index);
      const reader = page.streamTextContent().getReader();
      const lines = [];
      let line = { text: "", y: null };
      let previous = null;
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        for (const item of value.items) {
          if (typeof item.str !== "string") continue;
          length += item.str.length + 1;
          if (length > maxChars * 3) return { code: "text_limit" };
          if (item.str.trim()) line.y ??= item.transform[5];
          if (line.text && !touches(previous, item)) line.text += " ";
          line.text += item.str;
          previous = item;
          if (item.hasEOL) {
            lines.push(line);
            line = { text: "", y: null };
            previous = null;
          }
        }
      }
      lines.push(line);
      pages.push(
        attachDates(lines)
          .map((entry) => entry.text)
          .join("\n"),
      );
      page.cleanup();
    }
    return { pages };
  } finally {
    await pdf.loadingTask.destroy();
  }
}
try {
  parentPort.postMessage(await extract());
} catch (error) {
  parentPort.postMessage({
    code: error?.name === "PasswordException" ? "password" : "unreadable",
  });
}
