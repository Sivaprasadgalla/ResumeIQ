import { parentPort, workerData } from "node:worker_threads";
import { getDocumentProxy } from "unpdf";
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
      const parts = [];
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        for (const item of value.items) {
          if (typeof item.str !== "string") continue;
          const part = item.str + (item.hasEOL ? "\n" : " ");
          length += part.length;
          if (length > maxChars * 3) return { code: "text_limit" };
          parts.push(part);
        }
      }
      pages.push(parts.join(""));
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
