"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Clock3, Archive } from "lucide-react";
import { Button, PageHeader } from "@/components/ui/primitives";
import { Reveal } from "@/components/ui/motion";
import { useWorkspaceStore } from "@/stores/workspace-store";
import { deleteReports, savedReports, type SavedReport } from "./storage";
function plural(count: number, noun: string) {
  return `${count} ${noun}${count === 1 ? "" : "s"}`;
}
export function HistoryPanel({ compact = false }: { compact?: boolean }) {
  const [rows, setRows] = useState<SavedReport[]>([]),
    [message, setMessage] = useState("");
  const [query, setQuery] = useState(""),
    [sort, setSort] = useState("date");
  const [revision, refresh] = useState(0);
  const reload = useCallback(() => refresh((value) => value + 1), []);
  useEffect(() => {
    let current = true;
    savedReports()
      .then((items) => {
        if (current) setRows(items);
      })
      .catch(() => {
        if (current)
          setMessage(
            "Cannot read local history. Check browser storage permissions and retry.",
          );
      });
    return () => {
      current = false;
    };
  }, [revision]);
  async function remove(id?: string) {
    if (
      !window.confirm(
        id
          ? "Delete this saved report from this browser?"
          : "Delete every saved report from this browser?",
      )
    )
      return;
    try {
      await deleteReports(id);
      reload();
      setMessage(id ? "Report deleted." : "Saved history cleared.");
    } catch {
      setMessage("Deletion failed. Check browser permissions and retry.");
    }
  }
  const shown = rows
    .filter((row) => row.title.toLowerCase().includes(query.toLowerCase()))
    .sort((a, b) =>
      sort === "score" ? b.score - a.score : b.date.localeCompare(a.date),
    );
  return (
    <Reveal className="card form-card tool-card mt-4">
      <div className="form-heading">
        <span className="field-icon">
          <Archive size={19} />
        </span>
        <h2>{compact ? "Recent analyses" : "Browser-local history"}</h2>
      </div>
      {!compact && (
        <>
          <p className="sub">
            This browser automatically saves up to 10 full analysis reports on
            this device so they are available after a refresh. Reports can
            include evidence excerpts from the resume and job description. The
            original resume file, extracted resume text, and full job
            description are not saved. A one-way fingerprint is saved to
            recognize the same inputs and reuse their report. Anyone with access
            to this browser profile may read saved reports. Delete a report or
            clear history below to remove saved analyses.
          </p>
          <div className="actions">
            <Button onClick={() => void remove()}>Clear saved history</Button>
          </div>
        </>
      )}
      {!compact && (
        <div className="tool-fields">
          <label>
            Search by job title
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <label>
            Sort by
            <select value={sort} onChange={(e) => setSort(e.target.value)}>
              <option value="date">Newest first</option>
              <option value="score">Highest score</option>
            </select>
          </label>
        </div>
      )}
      <div role="status">{message}</div>
      <>
        {(compact ? shown.slice(0, 3) : shown).map((row) => (
          <article className="history-row" key={row.id}>
            <div>
              <strong>{row.title}</strong>
              <p className="sub">
                {new Date(row.date).toLocaleDateString()} · {row.score}% match ·{" "}
                {plural(row.breakdown.skills.counts.matched, "matched skill")} ·{" "}
                {plural(row.improvements, "improvement")}
              </p>
            </div>
            <div className="actions">
              <Link
                className="btn"
                href={"/dashboard/history/" + encodeURIComponent(row.id)}
              >
                Open report
              </Link>
              {!compact && (
                <Button onClick={() => void remove(row.id)}>Delete</Button>
              )}
            </div>
          </article>
        ))}
        {!shown.length && (
          <p className="sub">
            {query
              ? "No matching job titles."
              : "No saved analyses yet. Your next completed analysis will appear here."}
          </p>
        )}
        {message && <Button onClick={reload}>Refresh history</Button>}
      </>
    </Reveal>
  );
}
export function SavedView({ id }: { id: string }) {
  const router = useRouter();
  const [row, setRow] = useState<SavedReport>(),
    [status, setStatus] = useState("Opening the saved report…");
  useEffect(() => {
    let current = true;
    savedReports()
      .then((rows) => {
        if (current) {
          setRow(rows.find((row) => row.id === id));
          setStatus("This saved report could not be found.");
        }
      })
      .catch(() => {
        if (current) setStatus("Browser storage is unavailable.");
      });
    return () => {
      current = false;
    };
  }, [id]);
  return (
    <>
      <PageHeader
        title={row?.title ?? "Saved report"}
        description="Browser-local saved report"
      >
        <Link href="/dashboard/history" className="btn">
          Back to history
        </Link>
      </PageHeader>
      <Reveal className="card form-card tool-card">
        {row ? (
          <>
            <h2>{row.score}% compatibility</h2>
            <p>
              <Clock3 size={15} className="inline" />{" "}
              {new Date(row.date).toLocaleString()}
            </p>
            {Object.entries(row.breakdown).map(([name, b]) => (
              <div className="history-row" key={name}>
                <strong className="capitalize">{name}</strong>
                <span>
                  {b.score === null
                    ? "Inapplicable"
                    : Math.round(b.score) + "%"}{" "}
                  · {Math.round(100 * b.appliedWeight)}% weight
                </span>
              </div>
            ))}
            <p>
              {plural(row.improvements, "suggested improvement")}.
              {row.report
                ? " This saved report may include evidence excerpts, but not the original resume file, extracted resume text, or full job description."
                : " This older saved item contains summary details only."}
            </p>
            {row.report && (
              <Button
                onClick={() => {
                  useWorkspaceStore.getState().setAnalysisReport(row.report!);
                  router.push("/dashboard/results");
                }}
              >
                View full analysis
              </Button>
            )}
            <Link href="/dashboard/analyze" className="btn">
              New analysis
            </Link>
          </>
        ) : (
          <p role="status">{status}</p>
        )}
      </Reveal>
    </>
  );
}
