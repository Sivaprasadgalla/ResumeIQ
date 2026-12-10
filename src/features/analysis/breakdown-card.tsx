"use client";

import { Activity, Info } from "lucide-react";
import { ProgressFill, Reveal } from "@/components/ui/motion";
import { revealDelay } from "@/lib/motion";
import type { AnalysisReport } from "@/schemas/analysis";
import { getBreakdownRows } from "./selectors";

export function CompatibilityBreakdownCard({
  report,
}: {
  report: AnalysisReport;
}) {
  const rows = getBreakdownRows(report);

  return (
    <Reveal className="card chart-card" delay={revealDelay.charts}>
      <div className="card-title">
        <h2>Compatibility breakdown</h2>
        <Activity size={18} aria-hidden="true" />
      </div>
      <p className="sub">
        Weighted category compatibility using verified resume evidence
      </p>
      <div className="bars">
        {rows.map((row) => (
          <div className="bar-row breakdown-row" key={row.category}>
            <span title={row.fullLabel}>
              {row.label}
              <small className="bar-weight">
                {row.applicable
                  ? ` (${row.appliedWeightPct}%)`
                  : ` (${row.baseWeightPct}% N/A)`}
              </small>
            </span>
            {row.applicable && row.score !== null ? (
              <>
                <ProgressFill value={row.score} />
                <b>{Math.round(row.score)}%</b>
              </>
            ) : (
              <>
                <div
                  className="bar-track bar-track-na"
                  role="img"
                  aria-label={`${row.fullLabel}: Not applicable; weight redistributed`}
                />
                <b className="na-label">N/A</b>
              </>
            )}
          </div>
        ))}
      </div>
      <details className="methodology-details">
        <summary>
          <Info size={14} aria-hidden="true" />
          Scoring methodology
        </summary>
        <p className="sub">
          Base weights are Technical skills (40%), Experience relevance (30%),
          Keyword alignment (20%), and Qualifications (10%). Required items
          carry 2× weight vs. 1× for preferred items; Matched = 1, Partial =
          0.5, Not evidenced = 0. Categories with no evaluated requirements are
          marked N/A and their weight is redistributed proportionally.
        </p>
      </details>
    </Reveal>
  );
}
