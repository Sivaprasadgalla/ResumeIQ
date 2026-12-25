"use client";
import { useMemo } from "react";
import { Badge } from "@/components/ui/primitives";
import { resumeText } from "@/features/exports/resume";
import type { AnalysisReport } from "@/schemas/analysis";
import type { TailoredResume, TailoredReview } from "@/schemas/tailored-resume";
import { findJobTerms, findOmittedLines, findResumeIssues } from "./review";

function Items({ items }: { items: string[] }) {
  return (
    <ul className="review-items">
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  );
}

export function ResumeReview({
  resume,
  review,
  source,
  requirements,
}: {
  resume: TailoredResume;
  review: TailoredReview;
  source: string;
  requirements: AnalysisReport["requirements"];
}) {
  const { issues, omitted, terms } = useMemo(() => {
    const text = resumeText(resume);
    return {
      issues: findResumeIssues(resume, text),
      omitted: findOmittedLines(source, text),
      terms: findJobTerms(requirements, text),
    };
  }, [resume, source, requirements]);
  const checks = [...new Set([...issues, ...review.toCheck])];
  const total = terms.present.length + terms.missing.length;

  return (
    <section className="resume-review" aria-labelledby="resume-review-title">
      <h2 id="resume-review-title">Check before sending</h2>
      <p className="sub">
        Automatic checks compare words with your resume and can miss mistakes.
        Read every line before you apply.
      </p>
      {checks.length > 0 && (
        <div>
          <h3>To fix or confirm</h3>
          <Items items={checks} />
        </div>
      )}
      {total > 0 && (
        <div>
          <h3>
            Job terms named: {terms.present.length} of {total}
          </h3>
          {terms.missing.length > 0 && (
            <>
              <p className="sub">
                Not in this resume. Add one only if it is true for you.
              </p>
              <div className="req-badges">
                {terms.missing.map((term) => (
                  <Badge key={term}>{term}</Badge>
                ))}
              </div>
            </>
          )}
        </div>
      )}
      {omitted.length > 0 && (
        <details open>
          <summary>
            {omitted.length} original {omitted.length === 1 ? "line" : "lines"}{" "}
            left out or heavily reworded
          </summary>
          <Items items={omitted} />
        </details>
      )}
      {review.removed.length > 0 && (
        <details>
          <summary>
            {review.removed.length} unsupported{" "}
            {review.removed.length === 1 ? "item" : "items"} removed
          </summary>
          <Items items={review.removed} />
        </details>
      )}
      {review.restored > 0 && (
        <p className="sub">
          {review.restored}{" "}
          {review.restored === 1 ? "line keeps" : "lines keep"} your original
          wording because the rewrite added or dropped a claim.
        </p>
      )}
      {review.changes.length > 0 && (
        <details>
          <summary>
            {review.changes.length} reworded{" "}
            {review.changes.length === 1 ? "line" : "lines"}
          </summary>
          <ul className="review-changes">
            {review.changes.map(({ before, after }) => (
              <li key={before + after}>
                <p className="sub">
                  <strong>Before:</strong> {before}
                </p>
                <p>
                  <strong>After:</strong> {after}
                </p>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
