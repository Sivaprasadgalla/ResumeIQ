"use client";

import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  CheckCheck,
  CheckCircle2,
  CircleDashed,
  Layers2,
  Lightbulb,
  ShieldCheck,
  Target,
  Trash2,
} from "lucide-react";
import { ExportButton } from "@/features/exports/export-button";
import { reportDocument } from "@/features/exports/documents";
import { Distribution } from "@/components/charts/distribution";
import { Reveal } from "@/components/ui/motion";
import {
  Badge,
  Button,
  NewAnalysis,
  PageHeader,
} from "@/components/ui/primitives";
import { revealDelay } from "@/lib/motion";
import { useWorkspaceStore } from "@/stores/workspace-store";
import { AnalysisStatGrid, AnalysisSummaryBanner } from "./analysis-banner";
import { CompatibilityBreakdownCard } from "./breakdown-card";
import { EmptyAnalysisState } from "./empty-analysis";
import { RequirementStatusBadge } from "./requirement-badge";
import {
  CATEGORY_META,
  deriveAnalysisCounts,
  formatAnalysisTimestamp,
  getDistributionChartData,
  prioritizeRequirements,
} from "./selectors";

export function ResultsView() {
  const analysisReport = useWorkspaceStore((s) => s.analysisReport);
  const historyWarning = useWorkspaceStore((s) => s.historyWarning);
  const clearAnalysis = useWorkspaceStore((s) => s.clearAnalysis);

  if (!analysisReport) {
    return (
      <>
        <PageHeader
          title="Analysis results"
          description="Detailed compatibility report for your latest resume analysis."
        >
          <NewAnalysis />
        </PageHeader>
        <EmptyAnalysisState />
      </>
    );
  }

  const counts = deriveAnalysisCounts(analysisReport);
  const chart = getDistributionChartData(analysisReport);
  const gapHighlights = prioritizeRequirements(
    analysisReport.requirements,
  ).filter((r) => r.status !== "matched");

  return (
    <>
      <PageHeader
        title={analysisReport.jobTitle}
        description={`Analysis completed · ${formatAnalysisTimestamp(analysisReport.metadata.timestamp)}`}
      >
        <div className="actions">
          <Badge className="status-matched">
            <ShieldCheck size={12} aria-hidden="true" />
            Evidence checked
          </Badge>
          <Button
            type="button"
            onClick={() => {
              const { draft, tailored, tailoredNotes } =
                useWorkspaceStore.getState();
              if (
                !(draft.trim() || tailored || tailoredNotes.trim()) ||
                confirm(
                  "Clear these results, your tailored resume and your cover letter?",
                )
              )
                clearAnalysis();
            }}
          >
            <Trash2 size={15} aria-hidden="true" />
            Clear results
          </Button>
          <NewAnalysis />
        </div>
      </PageHeader>

      {historyWarning && <p role="alert">{historyWarning}</p>}
      <AnalysisSummaryBanner report={analysisReport} showSummary />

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
            hint: "Skills lacking resume evidence",
            index: 3,
            icon: <CircleDashed size={19} aria-hidden="true" />,
          },
          {
            label: "Suggestions",
            value: counts.suggestions,
            hint: "Rewrites to review",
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
          <p className="sub">
            Evidence across {counts.skills.total} evaluated technical{" "}
            {counts.skills.total === 1 ? "skill" : "skills"}
          </p>
          <Distribution data={chart.slices} />
        </Reveal>
      </div>

      <div className="insights-grid">
        <Reveal className="card chart-card" delay={revealDelay.recent}>
          <h2>Key strengths</h2>
          <p className="sub">Evidence-backed strengths found in your resume</p>
          {analysisReport.strengths.length > 0 ? (
            <ul className="analysis-list mt-4">
              {analysisReport.strengths.map((item) => (
                <li key={item}>
                  <CheckCircle2 size={15} aria-hidden="true" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="sub mt-4">No strengths were returned for this run.</p>
          )}
        </Reveal>

        <Reveal className="card chart-card" delay={revealDelay.recent}>
          <h2>Areas for improvement</h2>
          <p className="sub">
            Clarifications and evidence gaps identified against the role
          </p>
          {analysisReport.weaknesses.length > 0 ? (
            <ul className="analysis-list mt-4">
              {analysisReport.weaknesses.map((item) => (
                <li key={item}>
                  <AlertCircle size={15} aria-hidden="true" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="sub mt-4">
              No major improvement gaps were flagged in this analysis.
            </p>
          )}
        </Reveal>
      </div>

      <Reveal className="card chart-card mt-4" delay={revealDelay.recent}>
        <div className="recent-heading compact-heading">
          <div>
            <h2>Important missing or partial evidence</h2>
            <p className="sub">
              {gapHighlights.length > 0
                ? "Prioritized requirements where resume evidence is partial or not evidenced."
                : "Every evaluated requirement was matched by supporting resume evidence."}
            </p>
          </div>
          <Link className="btn" href="/dashboard/skills">
            Explore all {counts.requirements.total} requirements
            <ArrowRight size={15} aria-hidden="true" />
          </Link>
        </div>

        {gapHighlights.length > 0 && (
          <ul className="req-list mt-3">
            {gapHighlights.slice(0, 6).map((req) => (
              <li key={`${req.category}:${req.id}`} className="req-item">
                <div className="req-header">
                  <strong>{req.name}</strong>
                  <div className="req-badges">
                    <Badge>{CATEGORY_META[req.category].shortLabel}</Badge>
                    <Badge>{req.priority}</Badge>
                    <RequirementStatusBadge status={req.status} />
                  </div>
                </div>
                <p className="sub mt-1">{req.reason}</p>
                {req.evidence && (
                  <blockquote className="evidence-quote">
                    &ldquo;{req.evidence}&rdquo;
                  </blockquote>
                )}
              </li>
            ))}
          </ul>
        )}
      </Reveal>

      <Reveal
        className="card workspace-actions-card mt-4"
        delay={revealDelay.recent}
      >
        <div>
          <h2>Next actions</h2>
          <p className="sub">
            Inspect full evidence filters, copy truthful bullet rewrites, or
            start another analysis.
          </p>
          <ExportButton
            document={reportDocument(analysisReport)}
            label="Download report PDF"
          />
        </div>
        <div className="actions">
          <Link className="btn primary" href="/dashboard/skills">
            View skill gap analysis
            <ArrowRight size={15} aria-hidden="true" />
          </Link>
          <Link className="btn" href="/dashboard/tailored-resume">
            Tailor my resume
          </Link>
          <Link className="btn" href="/dashboard/cover-letter">
            Create cover letter
          </Link>
          <Link className="btn" href="/dashboard/optimizer">
            Review resume improvements
          </Link>
          <Link className="btn" href="/dashboard">
            Workspace overview
          </Link>
        </div>
      </Reveal>

      <p className="analysis-meta">
        Analysis ID {analysisReport.metadata.analysisId} · Prompt v
        {analysisReport.metadata.promptVersion} · Scoring v
        {analysisReport.metadata.scoringVersion} ·{" "}
        {analysisReport.metadata.durationMs} ms
        {analysisReport.metadata.tokenUsage?.totalTokens !== undefined
          ? ` · ${analysisReport.metadata.tokenUsage.totalTokens} tokens`
          : ""}
      </p>
    </>
  );
}
