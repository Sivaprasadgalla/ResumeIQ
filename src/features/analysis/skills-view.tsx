"use client";

import { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { ChevronDown, ChevronUp, RotateCcw, Search } from "lucide-react";
import { Reveal, useQuietMotion } from "@/components/ui/motion";
import {
  Badge,
  Button,
  NewAnalysis,
  PageHeader,
} from "@/components/ui/primitives";
import { duration, ease, revealDelay } from "@/lib/motion";
import type {
  EvaluatedRequirement,
  RequirementCategory,
  RequirementPriority,
  RequirementStatus,
} from "@/schemas/analysis";
import { useWorkspaceStore } from "@/stores/workspace-store";
import { EmptyAnalysisState } from "./empty-analysis";
import { RequirementStatusBadge } from "./requirement-badge";
import {
  CATEGORY_META,
  deriveAnalysisCounts,
  filterRequirements,
  hasActiveSkillFilters,
} from "./selectors";

function SkillRequirementCard({
  requirement,
}: {
  requirement: EvaluatedRequirement;
}) {
  const reduced = useQuietMotion();
  const [expanded, setExpanded] = useState(
    requirement.status === "not_evidenced" &&
      requirement.priority === "required",
  );

  return (
    <li className="card skill-card">
      <div className="skill-card-top">
        <div className="skill-title-block">
          <h3>{requirement.name}</h3>
          <div className="req-badges">
            <Badge>{CATEGORY_META[requirement.category].label}</Badge>
            <Badge
              className={
                requirement.priority === "required"
                  ? "priority-required"
                  : undefined
              }
            >
              {requirement.priority === "required" ? "Required" : "Preferred"}
            </Badge>
            <RequirementStatusBadge status={requirement.status} />
          </div>
        </div>
        <Button
          type="button"
          className="evidence-toggle"
          aria-expanded={expanded}
          onClick={() => setExpanded((prev) => !prev)}
        >
          {expanded ? (
            <>
              Hide evidence
              <ChevronUp size={15} aria-hidden="true" />
            </>
          ) : (
            <>
              View evidence
              <ChevronDown size={15} aria-hidden="true" />
            </>
          )}
        </Button>
      </div>

      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div
            initial={reduced ? false : { height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={reduced ? { opacity: 0 } : { height: 0, opacity: 0 }}
            transition={{ ease, duration: reduced ? 0 : duration.evidence }}
            className="overflow-hidden"
          >
            <div className="skill-card-body">
              <p className="sub">{requirement.reason}</p>
              {requirement.evidence ? (
                <blockquote className="evidence-quote">
                  <strong>Supporting resume quote:</strong> &ldquo;
                  {requirement.evidence}&rdquo;
                </blockquote>
              ) : (
                <p className="evidence-missing">
                  Not evidenced in the extracted resume text. Absence of mention
                  does not imply absence of capability.
                </p>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </li>
  );
}

export function SkillsView() {
  const analysisReport = useWorkspaceStore((s) => s.analysisReport);
  const skillFilters = useWorkspaceStore((s) => s.skillFilters);
  const setSkillFilters = useWorkspaceStore((s) => s.setSkillFilters);
  const resetSkillFilters = useWorkspaceStore((s) => s.resetSkillFilters);
  const reduced = useQuietMotion();

  if (!analysisReport) {
    return (
      <>
        <PageHeader
          title="Skill insights"
          description="Search and filter evaluated skills, evidence quotes, and priority gaps."
        >
          <NewAnalysis />
        </PageHeader>
        <EmptyAnalysisState
          title="No skill gap data available"
          description="Analyse a resume against a job description to inspect matched skills, partial matches, and not-evidenced requirements."
        />
      </>
    );
  }

  const counts = deriveAnalysisCounts(analysisReport).requirements;
  const filtered = filterRequirements(
    analysisReport.requirements,
    skillFilters,
  );
  const activeFilters = hasActiveSkillFilters(skillFilters);

  return (
    <>
      <PageHeader
        title="Skill insights"
        description={`${analysisReport.jobTitle} · Required gaps prioritized first`}
      >
        <div className="actions">
          <Link className="btn" href="/dashboard/results">
            Back to results
          </Link>
          <Link className="btn primary" href="/dashboard/optimizer">
            Resume optimizer
          </Link>
        </div>
      </PageHeader>

      <Reveal className="summary-strip" delay={revealDelay.banner}>
        <div className="card summary-chip">
          <span>Total evaluated</span>
          <strong>{counts.total}</strong>
        </div>
        <div className="card summary-chip">
          <span>Matched</span>
          <strong>{counts.matched}</strong>
        </div>
        <div className="card summary-chip">
          <span>Partial match</span>
          <strong>{counts.partial}</strong>
        </div>
        <div className="card summary-chip">
          <span>Not evidenced</span>
          <strong>{counts.notEvidenced}</strong>
        </div>
        <div className="card summary-chip">
          <span>Required / Preferred</span>
          <strong>
            {counts.required} / {counts.preferred}
          </strong>
        </div>
      </Reveal>

      <Reveal
        className="card filter-card"
        delay={revealDelay.stats}
        aria-label="Filter requirements"
      >
        <div className="filter-grid" role="search">
          <div className="filter-field filter-search">
            <label htmlFor="skill-search">Search requirements</label>
            <div className="search-input-wrap">
              <Search size={15} aria-hidden="true" />
              <input
                id="skill-search"
                type="search"
                value={skillFilters.query}
                placeholder="Search skill, keyword, or category…"
                onChange={(e) => setSkillFilters({ query: e.target.value })}
              />
            </div>
          </div>

          <div className="filter-field">
            <label htmlFor="filter-status">Match status</label>
            <select
              id="filter-status"
              value={skillFilters.status}
              onChange={(e) =>
                setSkillFilters({
                  status: e.target.value as RequirementStatus | "all",
                })
              }
            >
              <option value="all">All statuses</option>
              <option value="not_evidenced">Not evidenced</option>
              <option value="partial">Partial match</option>
              <option value="matched">Matched</option>
            </select>
          </div>

          <div className="filter-field">
            <label htmlFor="filter-priority">Priority</label>
            <select
              id="filter-priority"
              value={skillFilters.priority}
              onChange={(e) =>
                setSkillFilters({
                  priority: e.target.value as RequirementPriority | "all",
                })
              }
            >
              <option value="all">All priorities</option>
              <option value="required">Required</option>
              <option value="preferred">Preferred</option>
            </select>
          </div>

          <div className="filter-field">
            <label htmlFor="filter-category">Category</label>
            <select
              id="filter-category"
              value={skillFilters.category}
              onChange={(e) =>
                setSkillFilters({
                  category: e.target.value as RequirementCategory | "all",
                })
              }
            >
              <option value="all">All categories</option>
              <option value="skills">Technical skills</option>
              <option value="experience">Experience relevance</option>
              <option value="keywords">Keyword alignment</option>
              <option value="qualifications">Qualifications</option>
            </select>
          </div>
        </div>

        <div className="filter-footer">
          <p className="sub" role="status" aria-live="polite">
            Showing {filtered.length} of {counts.total} evaluated requirements
          </p>
          <Button
            type="button"
            disabled={!activeFilters}
            onClick={resetSkillFilters}
          >
            <RotateCcw size={14} aria-hidden="true" />
            Clear filters
          </Button>
        </div>
      </Reveal>

      <motion.div
        className="mt-4"
        initial={reduced ? false : { opacity: 0.96 }}
        animate={{ opacity: 1 }}
        transition={{ ease, duration: reduced ? 0 : duration.filter }}
      >
        {filtered.length === 0 ? (
          <div className="card empty">
            <h2>No matching requirements</h2>
            <p>
              Try clearing or broadening your search query and status filters.
            </p>
            <Button type="button" onClick={resetSkillFilters}>
              Clear filters
            </Button>
          </div>
        ) : (
          <ul className="skill-list">
            {filtered.map((req) => (
              <SkillRequirementCard
                key={`${req.category}:${req.id}`}
                requirement={req}
              />
            ))}
          </ul>
        )}
      </motion.div>
    </>
  );
}
