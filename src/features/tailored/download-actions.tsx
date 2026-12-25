"use client";
import { useState } from "react";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/primitives";
import { CopyActionButton } from "@/features/analysis/copy-button";
import {
  downloadResumeDocx,
  downloadResumePdf,
  downloadResumeText,
  resumeText,
} from "@/features/exports/resume";
import type { TailoredResume } from "@/schemas/tailored-resume";

const FORMATS = [
  ["Word", downloadResumeDocx],
  ["PDF", downloadResumePdf],
  ["TXT", downloadResumeText],
] as const;

export function DownloadActions({
  resume,
  title,
}: {
  resume: TailoredResume;
  title: string;
}) {
  const [busy, setBusy] = useState(""),
    [error, setError] = useState("");
  return (
    <div>
      <div className="actions">
        {FORMATS.map(([label, download]) => (
          <Button
            key={label}
            type="button"
            className={label === "Word" ? "primary" : undefined}
            disabled={Boolean(busy)}
            onClick={async () => {
              setBusy(label);
              setError("");
              try {
                await download(resume, title);
              } catch {
                setError(`The ${label} file could not be created. Try again.`);
              } finally {
                setBusy("");
              }
            }}
          >
            <Download size={15} aria-hidden="true" />
            {busy === label ? "Preparing…" : `Download ${label}`}
          </Button>
        ))}
        <CopyActionButton text={resumeText(resume)} label="Copy text" />
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
