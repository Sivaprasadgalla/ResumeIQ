import {
  enforceOrigin,
  reserve,
  GuardError,
  retryHeaders,
  logOperation,
} from "@/lib/security/operations";
import { MAX_PDF_BYTES, pdfIssue } from "@/features/resume/validation";
import { extractResume, ParseError } from "@/lib/pdf/service";
export const runtime = "nodejs";
const maxBody = MAX_PDF_BYTES + 64 * 1024;
let active = 0;
const headers = { "Cache-Control": "no-store" };
async function readFile(request: Request) {
  const type = request.headers.get("content-type") ?? "";
  if (!/^multipart\/form-data\s*;/i.test(type))
    throw new ParseError(
      415,
      "content_type",
      "Send a PDF as multipart form data.",
    );
  const oversized = () =>
    new ParseError(
      413,
      "too_large",
      "This upload exceeds 4 MB. Choose a smaller file.",
    );
  if (Number(request.headers.get("content-length")) > maxBody)
    throw oversized();
  const reader = request.body?.getReader();
  if (!reader)
    throw new ParseError(400, "missing_file", "Choose one resume PDF.");
  const chunks: ArrayBuffer[] = [];
  let size = 0;
  let expired = false;
  const timeout = setTimeout(() => {
    expired = true;
    void reader.cancel().catch(() => {});
  }, 15000);
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (expired)
        throw new ParseError(408, "timeout", "Upload timed out. Try again.");
      if (done) break;
      size += value.byteLength;
      if (size > maxBody) {
        void reader.cancel().catch(() => {});
        throw oversized();
      }
      chunks.push(new Uint8Array(value).buffer);
    }
  } finally {
    clearTimeout(timeout);
    reader.releaseLock();
  }
  const form = await new Response(new Blob(chunks), {
    headers: { "Content-Type": type },
  }).formData();
  const entries = Array.from(form.entries());
  const file = form.get("file");
  if (entries.length !== 1 || !(file instanceof File))
    throw new ParseError(400, "missing_file", "Choose one resume PDF.");
  const issue = await pdfIssue(file);
  if (issue) throw new ParseError(issue.status, "invalid_file", issue.message);
  return file;
}
export async function POST(request: Request) {
  if (active >= 3)
    return Response.json(
      {
        error: {
          code: "busy",
          message: "PDF processing is busy. Retry shortly.",
        },
      },
      { status: 503, headers },
    );
  active++;
  let release: (() => Promise<void>) | undefined;
  const started = Date.now();
  try {
    enforceOrigin(request);
    release = await reserve(request, "parse", crypto.randomUUID());
    const doc = await extractResume(await readFile(request), request.signal);
    logOperation("parse", started, 200);
    return Response.json(doc, { headers });
  } catch (e) {
    const error =
      e instanceof GuardError || e instanceof ParseError
        ? e
        : new ParseError(
            400,
            "invalid_request",
            "The upload could not be read. Choose the PDF again.",
          );
    logOperation("parse", started, error.status, error.code);
    return Response.json(
      { error: { code: error.code, message: error.message } },
      { status: error.status, headers: { ...headers, ...retryHeaders(error) } },
    );
  } finally {
    active--;
    await release?.();
  }
}
