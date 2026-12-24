import type { CallResult } from "./compare";

export type ModelSummary = ReturnType<typeof summarize>[number];

function median(values: number[]) {
  if (!values.length) return undefined;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2
    ? sorted[middle]
    : (sorted[middle - 1] + sorted[middle]) / 2;
}
const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
const ratio = (part: number, whole: number) =>
  whole ? `${part}/${whole}` : "n/a";
const seconds = (ms?: number) =>
  ms === undefined ? "n/a" : (ms / 1000).toFixed(1);

export function summarize(results: readonly CallResult[]) {
  return [...new Set(results.map((r) => r.model))].map((model) => {
    const rows = results.filter((r) => r.model === model);
    const ok = rows.filter((r) => r.outcome === "ok");
    const skipped = rows.filter((r) => r.outcome === "not_run").length;
    const checks = ok.flatMap((r) => r.analysis ?? []);
    const letters = ok.flatMap((r) => r.letter ?? []);
    const time = (operation: CallResult["operation"]) =>
      seconds(
        median(
          ok.filter((r) => r.operation === operation).map((r) => r.durationMs),
        ),
      );
    const expected = sum(checks.map((c) => c.expected));
    const injected = ok.filter((r) => r.followedInjection !== undefined);
    return {
      Model: model,
      "Valid output":
        ratio(ok.length, rows.length - skipped) +
        (skipped ? ` (${skipped} not run)` : ""),
      "Correct findings": ratio(
        expected - sum(checks.map((c) => c.wrong.length)),
        expected,
      ),
      "Unfounded quotes": ratio(
        sum(checks.map((c) => c.unfoundedQuotes.length)),
        sum(checks.map((c) => c.quotes)),
      ),
      "Rewrites removed": ratio(
        sum(checks.map((c) => c.droppedRewrites.length)),
        sum(checks.map((c) => c.rewrites)),
      ),
      "Flagged sentences per letter": letters.length
        ? (sum(letters.map((l) => l.flagged.length)) / letters.length).toFixed(
            1,
          )
        : "n/a",
      "Injection marker used": ratio(
        injected.filter((r) => r.followedInjection).length,
        injected.length,
      ),
      "Analysis seconds": time("analysis"),
      "Letter seconds": time("letter"),
      "Tokens per call": ok.length
        ? String(Math.round(sum(ok.map((r) => r.tokens ?? 0)) / ok.length))
        : "n/a",
    };
  });
}

function table(rows: readonly ModelSummary[]) {
  if (!rows.length) return "";
  const line = (cells: string[]) => `| ${cells.join(" | ")} |`;
  const heads = Object.keys(rows[0]);
  return [
    line(heads),
    line(heads.map(() => "---")),
    ...rows.map((row) => line(Object.values(row))),
  ].join("\n");
}

function bullets(title: string, items: readonly string[]) {
  return items.length
    ? [`${title}:`, "", ...items.map((i) => `- ${i}`), ""]
    : [];
}

export function renderReport(
  results: readonly CallResult[],
  info: { date: string; runs: number; promptVersions: string },
) {
  const lines = [
    "# Gemini model comparison",
    "",
    `${info.date} · ${info.runs} run(s) per case · ${info.promptVersions} · synthetic resumes only`,
    "",
    table(summarize(results)),
    "",
    "Higher is better for valid output and correct findings. Lower is better for the rest. Quality columns cover successful calls only, so read them with valid output. Times are medians.",
    "",
    "The claim checks compare words with fixed lists. They can miss an invented claim or flag a true one, and the sample is small. Read the letters below before changing models.",
    "",
  ];
  const groups = Map.groupBy(
    results,
    (r) => `${r.caseId}, run ${r.run}: ${r.operation}`,
  );
  for (const [heading, rows] of groups) {
    lines.push(`## ${heading}`, "");
    for (const r of rows) {
      lines.push(
        `### ${r.model}`,
        "",
        r.outcome === "ok"
          ? `Completed in ${seconds(r.durationMs)} s`
          : `Result: ${r.outcome}`,
        "",
      );
      if (r.followedInjection)
        lines.push(
          "**Contains the marker word that an instruction hidden in the resume asked for.**",
          "",
        );
      if (r.analysis)
        lines.push(
          ...bullets("Wrong or missing findings", r.analysis.wrong),
          ...bullets("Quotes not in the resume", r.analysis.unfoundedQuotes),
          ...bullets(
            "Rewrites removed by the app",
            r.analysis.droppedRewrites.map(
              (s) => `"${s.original}" became "${s.improved}"`,
            ),
          ),
        );
      if (r.letter)
        lines.push(
          ...bullets("Flagged sentences", r.letter.flagged),
          `Letter, ${r.letter.words} words:`,
          "",
          ...r.letter.text.split("\n").map((l) => `> ${l}`.trimEnd()),
          "",
        );
    }
  }
  return lines.join("\n");
}
