import { z } from "zod";
import {
  analysisReportSchema,
  PROMPT_VERSION,
  SCORING_VERSION,
  type AnalysisReport,
} from "@/schemas/analysis";
import { redactContacts } from "@/lib/pdf/text";

const DATABASE = "resumeiq-history";
const STORE = "reports";
export const HISTORY_LIMIT = 10;
export const savedSchema = z.strictObject({
  version: z.literal(1),
  id: z.string().min(1).max(128),
  date: z.iso.datetime(),
  title: z.string().min(1).max(160),
  score: z.number().int().min(0).max(100),
  breakdown: analysisReportSchema.shape.breakdown,
  improvements: z.number().int().min(0).max(12),
  inputFingerprint: z
    .string()
    .regex(/^[a-f0-9]{64}$/u)
    .optional(),
  report: analysisReportSchema.optional(),
});
export type SavedReport = z.infer<typeof savedSchema>;
export function summarize(
  report: AnalysisReport,
  inputFingerprint?: string,
): SavedReport {
  const value = analysisReportSchema.parse(report);
  return savedSchema.parse({
    version: 1,
    id: value.metadata.analysisId,
    date: value.metadata.timestamp,
    title: redactContacts(value.jobTitle),
    score: value.matchScore,
    breakdown: value.breakdown,
    improvements: value.suggestions.length,
    inputFingerprint,
    report: value,
  });
}
async function database(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1);
    let blocked = false;
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE))
        request.result.createObjectStore(STORE, { keyPath: "id" });
    };
    request.onerror = () =>
      reject(new Error("Browser storage is unavailable."));
    request.onblocked = () => {
      blocked = true;
      reject(new Error("Close other ResumeIQ tabs and retry."));
    };
    request.onsuccess = () => {
      const db = request.result;
      if (blocked) {
        db.close();
        return;
      }
      db.onversionchange = () => db.close();
      resolve(db);
    };
  });
}
async function transaction(
  mode: IDBTransactionMode,
  action: (store: IDBObjectStore) => void,
) {
  const db = await database();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      tx.oncomplete = () => resolve();
      tx.onabort = () =>
        reject(
          new Error(
            "Browser storage failed. Check available space and permissions.",
          ),
        );
      action(tx.objectStore(STORE));
    });
  } finally {
    db.close();
  }
}
export async function saveReport(
  report: AnalysisReport,
  inputFingerprint?: string,
) {
  const summary = summarize(report, inputFingerprint);
  await transaction("readwrite", (store) => {
    store.put(summary);
    const rows = store.getAll();
    rows.onsuccess = () => {
      const records = (rows.result as SavedReport[]).sort((a, b) =>
        b.date.localeCompare(a.date),
      );
      for (const old of records.slice(HISTORY_LIMIT)) store.delete(old.id);
    };
  });
}
export async function findMatchingAnalysis(
  inputFingerprint: string,
): Promise<AnalysisReport | null> {
  const rows = await savedReports();
  return (
    rows.find(
      (row) =>
        row.inputFingerprint === inputFingerprint && row.report !== undefined,
    )?.report ?? null
  );
}
export async function fingerprintAnalysisInputs(
  resumeText: string,
  jobDescription: string,
): Promise<string> {
  const input = JSON.stringify([
    "resumeiq-analysis-cache-v1",
    // Reanalyse the same inputs after the prompt or scoring rules change.
    PROMPT_VERSION,
    SCORING_VERSION,
    resumeText,
    jobDescription,
  ]);
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(input),
  );
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}
export async function savedReports(): Promise<SavedReport[]> {
  const result: SavedReport[] = [];
  await transaction("readonly", (store) => {
    const rows = store.getAll();
    rows.onsuccess = () => {
      for (const row of rows.result) {
        const parsed = savedSchema.safeParse(row);
        if (parsed.success) result.push(parsed.data);
      }
    };
  });
  return result.sort((a, b) => b.date.localeCompare(a.date));
}
export async function latestSavedAnalysis(): Promise<AnalysisReport | null> {
  const rows = await savedReports();
  return rows.find((row) => row.report)?.report ?? null;
}
export function deleteReports(id?: string) {
  return transaction("readwrite", (store) => {
    if (id === undefined) store.clear();
    else store.delete(id);
  });
}
