"use client";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/primitives";
import { findUnsupportedClaims, type LetterSources } from "./claims";

export function LetterCheck({
  draft,
  resume,
  job,
  title,
  company,
  onShow,
}: {
  draft: string;
  title: string;
  company: string;
  onShow: (start: number, end: number) => void;
} & Pick<LetterSources, "resume" | "job">) {
  const [confirmed, setConfirmed] = useState<string[]>([]);
  const claims = useMemo(
    () =>
      findUnsupportedClaims(draft, { resume, job, names: [title, company] }),
    [draft, resume, job, title, company],
  ).filter((claim) => !confirmed.includes(claim.sentence));

  return (
    <section className="letter-check" aria-labelledby="letter-check-title">
      <h3 id="letter-check-title">
        {claims.length
          ? `${claims.length} ${claims.length === 1 ? "sentence" : "sentences"} to check`
          : "No unsupported wording found"}
      </h3>
      <p className="sub">
        {claims.length
          ? "These use wording that is not in your resume. Edit each one, or keep it if it is true."
          : "This compares words with your resume and can miss claims. Read the letter before sending."}
      </p>
      {claims.length > 0 && (
        <ul>
          {claims.map((claim) => (
            <li key={claim.sentence}>
              <p>{claim.sentence}</p>
              <p className="sub">
                Not in your resume: <strong>{claim.terms.join(", ")}</strong>
              </p>
              <div className="actions">
                <Button
                  type="button"
                  onClick={() =>
                    onShow(claim.start, claim.start + claim.sentence.length)
                  }
                >
                  Show in letter
                </Button>
                <Button
                  type="button"
                  onClick={() =>
                    setConfirmed((items) => [...items, claim.sentence])
                  }
                >
                  Keep, it is true
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
