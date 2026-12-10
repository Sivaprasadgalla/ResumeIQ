"use client";

import { CalendarDays, ShieldCheck } from "lucide-react";
import { Counter, Reveal } from "@/components/ui/motion";
import { duration, revealDelay } from "@/lib/motion";
import type { AnalysisReport } from "@/schemas/analysis";
import { Contours } from "@/components/ui/contours";
import { ScoreRing } from "./score-ring";
import { classifyCompatibility, formatAnalysisTimestamp } from "./selectors";

export function AnalysisSummaryBanner({
  report,
  showSummary = true,
}: {
  report: AnalysisReport;
  showSummary?: boolean;
}) {
  const classification = classifyCompatibility(report.matchScore);

  return (
    <Reveal
      className="snapshot real-snapshot"
      kind="banner"
      delay={revealDelay.banner}
    >
      <Contours />
      <div className="real-snapshot-layout">
        <div className="snapshot-content">
          <span className="report-label">
            <ShieldCheck size={13} aria-hidden="true" />
            Real analysis · {classification.label}
          </span>
          <h2>{report.jobTitle}</h2>
          {showSummary && <p className="real-summary">{report.summary}</p>}
          <p className="real-meta-row">
            <span>
              <CalendarDays size={14} aria-hidden="true" />
              {formatAnalysisTimestamp(report.metadata.timestamp)}
            </span>
          </p>
          <p className="real-disclaimer">{report.disclaimer}</p>
        </div>
        <div className="real-score-panel">
          <ScoreRing value={report.matchScore} />
          <span className="score-caption">Compatibility estimate</span>
        </div>
      </div>
    </Reveal>
  );
}

export type StatCardItem = {
  label: string;
  value: number;
  suffix?: string;
  hint: string;
  index: number;
  icon: React.ReactNode;
};

export function AnalysisStatGrid({ cards }: { cards: StatCardItem[] }) {
  return (
    <div className="stats">
      {cards.map((card) => (
        <Reveal
          key={card.label}
          kind="stat"
          delay={revealDelay.stats + (card.index - 1) * duration.statStagger}
          className={"card stat stat-" + card.index}
        >
          <div className="stat-top">
            <h3>{card.label}</h3>
            {card.icon}
          </div>
          <strong>
            <Counter value={card.value} suffix={card.suffix} />
          </strong>
          <p>{card.hint}</p>
        </Reveal>
      ))}
    </div>
  );
}
