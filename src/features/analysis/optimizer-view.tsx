"use client";

import { useState } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { Check, CheckCircle2, FileText } from "lucide-react";
import { Reveal, useQuietMotion } from "@/components/ui/motion";
import {
  Badge,
  Button,
  NewAnalysis,
  PageHeader,
} from "@/components/ui/primitives";
import { duration, ease, revealDelay } from "@/lib/motion";
import { useWorkspaceStore } from "@/stores/workspace-store";
import { CopyActionButton } from "./copy-button";
import { EmptyAnalysisState } from "./empty-analysis";
import {
  formatAllImprovementsForCopy,
  getSuggestionKey,
  getSuggestionSections,
} from "./selectors";

export function OptimizerView() {
  const analysisReport = useWorkspaceStore((s) => s.analysisReport);
  const reviewedSuggestions = useWorkspaceStore((s) => s.reviewedSuggestions);
  const toggleReviewedSuggestion = useWorkspaceStore(
    (s) => s.toggleReviewedSuggestion,
  );
  const [selectedSection, setSelectedSection] = useState("all");
  const reduced = useQuietMotion();

  if (!analysisReport) {
    return (
      <>
        <PageHeader
          title="Resume optimizer"
          description="Side-by-side truthful rewrite suggestions grounded in your resume."
        >
          <NewAnalysis />
        </PageHeader>
        <EmptyAnalysisState
          title="No optimization suggestions available"
          description="Run an analysis first to review evidence-grounded wording improvements."
        />
      </>
    );
  }

  const suggestions = analysisReport.suggestions;
  const sections = getSuggestionSections(suggestions);
  const visibleEntries = suggestions
    .map((suggestion, index) => ({
      suggestion,
      key: getSuggestionKey(suggestion, index),
      index,
    }))
    .filter(
      (item) =>
        selectedSection === "all" ||
        item.suggestion.section === selectedSection,
    );

  const reviewedCount = suggestions.filter((s, idx) =>
    reviewedSuggestions.includes(getSuggestionKey(s, idx)),
  ).length;
  const progressPct =
    suggestions.length > 0 ? (reviewedCount / suggestions.length) * 100 : 0;

  return (
    <>
      <PageHeader
        title="Resume optimizer"
        description={`${analysisReport.jobTitle} · Check each rewrite is accurate before using it; original PDF is unchanged`}
      >
        <div className="actions">
          <Link className="btn" href="/dashboard/results">
            Back to results
          </Link>
          <Link className="btn" href="/dashboard/skills">
            Skill insights
          </Link>
          <Link className="btn" href="/dashboard/tailored-resume">
            Tailor my resume
          </Link>
        </div>
      </PageHeader>

      {suggestions.length === 0 ? (
        <Reveal className="card empty">
          <FileText size={34} aria-hidden="true" />
          <h2>No improvement rewrites returned</h2>
          <p>
            The analysis did not identify grounded bullet rewrites to suggest
            without inventing details.
          </p>
          <div className="actions">
            <Link className="btn" href="/dashboard/results">
              Return to results
            </Link>
            <NewAnalysis />
          </div>
        </Reveal>
      ) : (
        <>
          <Reveal className="card chart-card" delay={revealDelay.banner}>
            <div className="optimizer-toolbar">
              <div className="review-progress-block">
                <div className="review-progress-head">
                  <h2>Review progress</h2>
                  <span role="status" aria-live="polite">
                    {reviewedCount} of {suggestions.length} reviewed
                  </span>
                </div>
                <div className="bar-track mt-2" aria-hidden="true">
                  <motion.i
                    animate={{ width: `${progressPct}%` }}
                    transition={{
                      ease,
                      duration: reduced ? 0 : duration.review,
                    }}
                  />
                </div>
              </div>

              <div className="actions">
                {sections.length > 1 && (
                  <div className="filter-field inline-filter">
                    <label htmlFor="optimizer-section" className="sr-only">
                      Filter by resume section
                    </label>
                    <select
                      id="optimizer-section"
                      value={selectedSection}
                      onChange={(e) => setSelectedSection(e.target.value)}
                    >
                      <option value="all">
                        All sections ({suggestions.length})
                      </option>
                      {sections.map((section) => (
                        <option key={section} value={section}>
                          {section}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                <CopyActionButton
                  text={formatAllImprovementsForCopy(suggestions)}
                  label="Copy all improvements"
                  copiedLabel="Copied all"
                  className="primary"
                />
              </div>
            </div>
          </Reveal>

          <ul className="optimizer-list mt-4">
            {visibleEntries.map(({ suggestion, key, index }) => {
              const isReviewed = reviewedSuggestions.includes(key);
              return (
                <motion.li
                  key={key}
                  className={
                    "card optimizer-card" + (isReviewed ? " reviewed" : "")
                  }
                  initial={reduced ? false : { opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    ease,
                    duration: reduced ? 0 : duration.skillCard,
                  }}
                >
                  <div className="optimizer-card-head">
                    <div className="req-badges">
                      <Badge>{suggestion.section}</Badge>
                      <Badge>Suggestion {index + 1}</Badge>
                      {isReviewed && (
                        <Badge className="status-matched">
                          <CheckCircle2 size={12} aria-hidden="true" />
                          Reviewed
                        </Badge>
                      )}
                    </div>
                    <div className="actions">
                      <Button
                        type="button"
                        aria-pressed={isReviewed}
                        onClick={() => toggleReviewedSuggestion(key)}
                      >
                        <Check size={14} aria-hidden="true" />
                        {isReviewed ? "Reviewed" : "Mark as reviewed"}
                      </Button>
                      <CopyActionButton
                        text={suggestion.improved}
                        label="Copy improvement"
                        copiedLabel="Copied"
                      />
                    </div>
                  </div>

                  <div className="comparison-grid">
                    <div className="comparison-pane">
                      <span className="comparison-label">Original</span>
                      <p>{suggestion.original}</p>
                    </div>
                    <div className="comparison-pane improved-pane">
                      <span className="comparison-label">Improved</span>
                      <p>{suggestion.improved}</p>
                    </div>
                  </div>

                  <p className="sub mt-3">
                    <strong>Why this helps:</strong> {suggestion.reason}
                  </p>
                </motion.li>
              );
            })}
          </ul>
        </>
      )}
    </>
  );
}
