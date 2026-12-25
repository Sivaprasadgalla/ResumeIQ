"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { FileUser, Settings2 } from "lucide-react";
import { Button, PageHeader, Textarea } from "@/components/ui/primitives";
import { Reveal } from "@/components/ui/motion";
import { analysisErrorPayloadSchema } from "@/schemas/analysis";
import {
  MAX_NOTES_CHARS,
  tailoredResumeResponse,
} from "@/schemas/tailored-resume";
import { useWorkspaceStore } from "@/stores/workspace-store";
import { DownloadActions } from "./download-actions";
import { ResumeFields } from "./resume-fields";
import { ResumeReview } from "./resume-review";
import { findContactDetails } from "./review";

export function TailoredResumeView() {
  const report = useWorkspaceStore((s) => s.analysisReport),
    source = useWorkspaceStore((s) => s.parsedResume),
    job = useWorkspaceStore((s) => s.jobDescription),
    tailored = useWorkspaceStore((s) => s.tailored),
    edited = useWorkspaceStore((s) => s.tailoredEdited),
    notes = useWorkspaceStore((s) => s.tailoredNotes);
  const [busy, setBusy] = useState(false),
    [notice, setNotice] = useState(""),
    [error, setError] = useState("");
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);
  const ready = Boolean(report && source && job.trim());

  async function generate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!report || !source || !ready || active.current) return;
    if (edited && !confirm("Replace your edited resume with a new version?"))
      return;
    const control = new AbortController();
    active.current = control;
    setBusy(true);
    setError("");
    setNotice("Tailoring your resume. This can take up to a minute…");
    try {
      const response = await fetch("/api/v1/tailored-resume", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: control.signal,
        body: JSON.stringify({
          resumeText: source.redactedText,
          jobDescription: job,
          consent: true,
          title: report.jobTitle.slice(0, 160),
          gaps: report.requirements
            .filter((item) => item.status === "not_evidenced")
            .map((item) => item.name)
            .slice(0, 60),
          notes,
        }),
      });
      const payload = await response.json();
      if (!response.ok) {
        const failure = analysisErrorPayloadSchema.safeParse(payload?.error);
        throw new Error(
          failure.success
            ? failure.data.message
            : "Tailoring failed. Try again.",
        );
      }
      const result = tailoredResumeResponse.parse(payload);
      if (control.signal.aborted) return;
      const contact = [
        result.resume.contact,
        ...findContactDetails(source.text),
      ]
        .filter(Boolean)
        .join(" | ");
      useWorkspaceStore.setState({
        tailored: { ...result, resume: { ...result.resume, contact } },
        tailoredEdited: false,
      });
      setNotice("Your tailored resume is ready to review.");
    } catch (cause) {
      if (control.signal.aborted) return;
      setNotice("");
      setError(
        cause instanceof TypeError
          ? "Connection failed. Check your connection and retry."
          : cause instanceof Error && cause.name === "Error"
            ? cause.message
            : "The resume could not be validated. Try again.",
      );
    } finally {
      if (active.current === control) {
        active.current = null;
        setBusy(false);
      }
    }
  }

  return (
    <>
      <PageHeader
        title="Tailored resume"
        description="Rework your resume for this job, using only facts you have provided."
      />
      <div className="letter-grid">
        <Reveal className="card form-card tool-card">
          <div className="form-heading">
            <span className="field-icon">
              <Settings2 size={19} />
            </span>
            <h2>Tailoring settings</h2>
          </div>
          {ready ? (
            <p className="sub">
              Target role: <strong>{report?.jobTitle}</strong>
            </p>
          ) : (
            <p className="sub">
              A new analysis supplies the resume and job description. They are
              not kept after a refresh.{" "}
              <Link className="underline" href="/dashboard/analyze">
                Start an analysis
              </Link>
            </p>
          )}
          <form onSubmit={generate}>
            <fieldset disabled={busy} className="tool-card">
              <label>
                Facts your resume leaves out (optional)
                <Textarea
                  className="resume-notes"
                  rows={4}
                  maxLength={MAX_NOTES_CHARS}
                  value={notes}
                  placeholder="For example: used GraphQL at Example Studio in 2024"
                  aria-describedby="notes-help"
                  onChange={(e) =>
                    useWorkspaceStore.setState({
                      tailoredNotes: e.target.value,
                    })
                  }
                />
              </label>
              <p id="notes-help" className="sub">
                Skills the job asks for are added only if your resume or these
                notes mention them.
              </p>
              <label className="consent-label">
                <input required type="checkbox" name="consent" />
                Send the contact-masked resume, job description and these notes
                to an external processing service. Use synthetic or non-personal
                information with the unpaid service.
              </label>
              <Button className="primary" disabled={!ready || busy}>
                {tailored ? "Tailor again" : "Tailor my resume"}
              </Button>
            </fieldset>
          </form>
          {busy && (
            <Button
              type="button"
              onClick={() => {
                active.current?.abort();
                setNotice("Tailoring cancelled.");
              }}
            >
              Cancel
            </Button>
          )}
          <p role="status">{notice}</p>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          {tailored && report && source && !busy && (
            <ResumeReview
              resume={tailored.resume}
              review={tailored.review}
              source={source.text}
              requirements={report.requirements}
            />
          )}
        </Reveal>
        <Reveal className="card form-card tool-card">
          <div className="form-heading">
            <span className="field-icon">
              <FileUser size={19} />
            </span>
            <h2>Your tailored resume</h2>
          </div>
          {tailored ? (
            <>
              <p className="sub">
                Downloads use one column, standard headings and selectable text,
                which applicant tracking systems can usually read.
              </p>
              <DownloadActions
                resume={tailored.resume}
                title={report?.jobTitle ?? ""}
              />
              <ResumeFields
                resume={tailored.resume}
                disabled={busy}
                onChange={(resume) =>
                  useWorkspaceStore.setState({
                    tailored: { ...tailored, resume },
                    tailoredEdited: true,
                  })
                }
              />
            </>
          ) : (
            <p className="sub">
              Your new resume will appear here, ready to edit and download as
              Word, PDF or plain text.
            </p>
          )}
        </Reveal>
      </div>
    </>
  );
}
