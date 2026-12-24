"use client";

import Link from "next/link";
import {
  ArrowUpRight,
  CheckCheck,
  CircleDashed,
  Layers2,
  Lightbulb,
  Target,
  Trash2,
} from "lucide-react";
import { HistoryPanel } from "@/features/history/history-view";
import { Distribution } from "@/components/charts/distribution";
import { Reveal } from "@/components/ui/motion";
import { Button, EmptyState } from "@/components/ui/primitives";
import { revealDelay } from "@/lib/motion";
import { hasUnsavedWork, useWorkspaceStore } from "@/stores/workspace-store";
import { AnalysisStatGrid, AnalysisSummaryBanner } from "./analysis-banner";
import { CompatibilityBreakdownCard } from "./breakdown-card";
import { deriveAnalysisCounts, getDistributionChartData } from "./selectors";

export function MyWorkspaceView() {
  const analysisReport = useWorkspaceStore((s) => s.analysisReport);
  const resetWorkspace = useWorkspaceStore((s) => s.resetWorkspace);

  if (!analysisReport) {
    return (
      <>
        <EmptyState />
        <HistoryPanel compact />
      </>
    );
  }

  const counts = deriveAnalysisCounts(analysisReport);
  const chart = getDistributionChartData(analysisReport);

  return (
    <>
      <AnalysisSummaryBanner report={analysisReport} showSummary={false} />
      <AnalysisStatGrid
        cards={[
          {
            label: "Match score",
            value: analysisReport.matchScore,
            suffix: "%",
            hint: "Weighted compatibility",
            index: 1,
            icon: <Target size={19} aria-hidden="true" />,
          },
          {
            label: "Matched skills",
            value: counts.skills.matched,
            hint:
              counts.skills.partial > 0
                ? `${counts.skills.partial} partial match${counts.skills.partial === 1 ? "" : "es"}`
                : "Fully evidenced skills",
            index: 2,
            icon: <CheckCheck size={19} aria-hidden="true" />,
          },
          {
            label: "Not evidenced",
            value: counts.skills.notEvidenced,
            hint: "Skills without evidence",
            index: 3,
            icon: <CircleDashed size={19} aria-hidden="true" />,
          },
          {
            label: "Suggestions",
            value: counts.suggestions,
            hint: "Suggested improvements",
            index: 4,
            icon: <Lightbulb size={19} aria-hidden="true" />,
          },
        ]}
      />
      <div className="chart-grid">
        <CompatibilityBreakdownCard report={analysisReport} />
        <Reveal className="card chart-card" delay={revealDelay.charts}>
          <div className="card-title">
            <h2>Skill distribution</h2>
            <Layers2 size={18} aria-hidden="true" />
          </div>
          <p className="sub">Evidence across evaluated technical skills</p>
          <Distribution data={chart.slices} />
        </Reveal>
      </div>
      <Reveal
        className="card workspace-actions-card"
        delay={revealDelay.recent}
        aria-label="Active analysis actions"
      >
        <div>
          <h2>Active in-memory analysis</h2>
          <p className="sub">
            The full report is available in this tab. Manage optional saved
            summaries in Analysis history.
          </p>
        </div>
        <div className="actions">
          <Link className="btn primary" href="/dashboard/results">
            Open full results
            <ArrowUpRight size={15} aria-hidden="true" />
          </Link>
          <Link className="btn" href="/dashboard/skills">
            Skill gap analysis
          </Link>
          <Link className="btn" href="/dashboard/optimizer">
            Resume optimizer
          </Link>
          <Button
            type="button"
            onClick={() => {
              if (
                !hasUnsavedWork(useWorkspaceStore.getState()) ||
                confirm("Clear the current resume, analysis and letter?")
              )
                resetWorkspace();
            }}
          >
            <Trash2 size={15} aria-hidden="true" />
            Clear workspace
          </Button>
        </div>
      </Reveal>
      <HistoryPanel compact />
    </>
  );
}
