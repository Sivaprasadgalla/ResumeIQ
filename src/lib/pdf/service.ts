import { Worker } from "node:worker_threads";
import { join } from "node:path";
import {
  MAX_RESUME_CHARS,
  textSchema,
  type ParsedResume,
} from "@/features/resume/validation";
import { normalizeText, redactContacts } from "./text";
const issues = {
  page_limit: "This PDF exceeds the 100-page processing limit.",
  text_limit:
    "Extracted text exceeds the 30,000-character processing limit. Choose a shorter resume.",
  password: "This PDF is password-protected. Choose an unlocked copy.",
  unreadable: "This PDF could not be read. Export a new PDF and try again.",
  no_text:
    "No usable text was found. OCR is not supported. Choose a text-based PDF.",
  timeout: "Processing timed out. Try a smaller PDF.",
  busy: "PDF processing is busy. Try again shortly.",
};
export class ParseError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}
type Result = { pages: string[] } | { code: keyof typeof issues };
export async function extractResume(
  file: File,
  signal: AbortSignal,
): Promise<ParsedResume> {
  const bytes = await file.arrayBuffer();
  signal.throwIfAborted();
  const worker = new Worker(
    join(process.cwd(), "src/lib/pdf/extract-worker.mjs"),
    {
      workerData: { bytes, maxChars: MAX_RESUME_CHARS, maxPages: 100 },
      transferList: [bytes],
      resourceLimits: { maxOldGenerationSizeMb: 128 },
      stdout: true,
      stderr: true,
    },
  );
  worker.stdout.resume();
  worker.stderr.resume();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let abort: () => void = () => {};
  try {
    const result = await new Promise<Result>((resolve, reject) => {
      abort = () =>
        reject(new ParseError(400, "cancelled", "Upload cancelled."));
      signal.addEventListener("abort", abort, { once: true });
      if (signal.aborted) abort();
      timer = setTimeout(
        () => reject(new ParseError(503, "timeout", issues.timeout)),
        12000,
      );
      worker.once("message", resolve);
      worker.once("error", () =>
        reject(new ParseError(422, "unreadable", issues.unreadable)),
      );
      worker.once("exit", () =>
        reject(new ParseError(422, "unreadable", issues.unreadable)),
      );
    });
    if ("code" in result)
      throw new ParseError(422, result.code, issues[result.code]);
    const pages = result.pages.map(normalizeText);
    const text = normalizeText(pages.join("\n\n"));
    if (text.length > MAX_RESUME_CHARS)
      throw new ParseError(422, "text_limit", issues.text_limit);
    if (!textSchema.safeParse(text).success)
      throw new ParseError(422, "no_text", issues.no_text);
    return {
      text,
      redactedText: redactContacts(text),
      pageCount: pages.length,
      characterCount: text.length,
      warnings: pages.some((p) => !p)
        ? ["Some pages contained no extractable text."]
        : [],
    };
  } finally {
    clearTimeout(timer);
    signal.removeEventListener("abort", abort);
    await worker.terminate();
  }
}
