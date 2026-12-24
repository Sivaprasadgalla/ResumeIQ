"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { FilePenLine, Settings2 } from "lucide-react";
import { Button, PageHeader, Textarea } from "@/components/ui/primitives";
import { Reveal } from "@/components/ui/motion";
import { useWorkspaceStore } from "@/stores/workspace-store";
import { lengths, tones, letterResponse } from "@/schemas/letter";
import { analysisErrorPayloadSchema } from "@/schemas/analysis";
import { CopyActionButton } from "@/features/analysis/copy-button";
import { downloadLetterText } from "@/features/exports/documents";
import { ExportButton } from "@/features/exports/export-button";
import { LetterCheck } from "./letter-check";
export function LetterEditor() {
  const report = useWorkspaceStore((s) => s.analysisReport),
    resume = useWorkspaceStore((s) => s.parsedResume),
    job = useWorkspaceStore((s) => s.jobDescription);
  const draft = useWorkspaceStore((s) => s.draft),
    edited = useWorkspaceStore((s) => s.edited);
  const [title, setTitle] = useState(report?.jobTitle ?? ""),
    [company, setCompany] = useState("");
  const [busy, setBusy] = useState(false),
    [notice, setNotice] = useState("");
  const active = useRef<AbortController | null>(null);
  const editor = useRef<HTMLTextAreaElement>(null);
  function showSentence(start: number, end: number) {
    const field = editor.current;
    if (!field) return;
    // Focusing after moving the caret scrolls the sentence into view.
    field.blur();
    field.setSelectionRange(start, start);
    field.focus();
    field.setSelectionRange(start, end);
  }
  useEffect(
    () => () => {
      active.current?.abort();
    },
    [],
  );
  const ready = Boolean(report && resume && job.trim());
  async function generate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!ready || active.current || !resume || !report) return;
    if (edited && !confirm("Replace your edited letter with a new draft?"))
      return;
    const fields = Object.fromEntries(new FormData(e.currentTarget));
    const control = new AbortController();
    active.current = control;
    setBusy(true);
    setNotice("Generating your draft…");
    try {
      const response = await fetch("/api/v1/cover-letter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: control.signal,
        body: JSON.stringify({
          ...fields,
          title,
          company,
          consent: fields.consent === "on",
          resumeText: resume.redactedText,
          jobDescription: job,
          evidence: report.requirements
            .flatMap((q) =>
              q.evidenceVerified && q.evidence ? [q.evidence] : [],
            )
            .slice(0, 12),
        }),
      });
      const payload = await response.json();
      if (!response.ok) {
        const parsed = analysisErrorPayloadSchema.safeParse(payload?.error);
        throw new Error(
          parsed.success
            ? parsed.data.message
            : "Generation failed. Try again.",
        );
      }
      const result = letterResponse.parse(payload);
      if (!control.signal.aborted) {
        useWorkspaceStore.setState({ draft: result.letter, edited: false });
        setNotice("Draft ready for review.");
      }
    } catch (error) {
      if (!control.signal.aborted)
        setNotice(
          error instanceof TypeError
            ? "Connection failed. Check your connection and retry."
            : error instanceof Error && error.name === "Error"
              ? error.message
              : "The draft could not be validated. Try again.",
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
        title="Cover letters"
        description="Shape an application letter around the evidence in your resume."
      />
      <div className="letter-grid">
        <Reveal className="card form-card tool-card">
          <div className="form-heading">
            <span className="field-icon">
              <Settings2 size={19} />
            </span>
            <h2>Letter settings</h2>
          </div>
          {!ready && (
            <p className="sub">
              A new analysis supplies the resume and job description for your
              letter. Completed reports are saved in browser-local history.{" "}
              <Link className="underline" href="/dashboard/analyze">
                Start an analysis
              </Link>
            </p>
          )}
          <form onSubmit={generate}>
            <fieldset disabled={busy} className="tool-card">
              <label>
                Target job title
                <input
                  required
                  maxLength={160}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </label>
              <label>
                Company name
                <input
                  required
                  maxLength={160}
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                />
              </label>
              <label>
                Hiring manager (optional)
                <input name="manager" maxLength={120} />
              </label>
              <div className="tool-fields">
                <label>
                  Tone
                  <select name="tone">
                    {tones.map((t) => (
                      <option key={t}>{t}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Length
                  <select name="length" defaultValue="Standard">
                    {lengths.map((t) => (
                      <option key={t}>{t}</option>
                    ))}
                  </select>
                </label>
              </div>
              <label>
                Additional instructions (optional)
                <Textarea name="instructions" maxLength={1000} rows={2} />
              </label>
              <label className="consent-label">
                <input required type="checkbox" name="consent" />
                Send the contact-masked source text and these settings to an
                external processing service for this letter. Use synthetic or
                non-personal information with the unpaid service.
              </label>
              <Button className="primary" disabled={!ready || busy}>
                {draft ? "Regenerate cover letter" : "Generate cover letter"}
              </Button>
            </fieldset>
          </form>
          {busy && (
            <Button
              onClick={() => {
                active.current?.abort();
                setNotice(
                  "Generation cancelled. Your previous text is available.",
                );
              }}
            >
              Cancel generation
            </Button>
          )}
        </Reveal>
        <Reveal className="card form-card tool-card letter-paper">
          <div className="form-heading">
            <span className="field-icon">
              <FilePenLine size={19} />
            </span>
            <h2>
              <label htmlFor="letter-draft">Your draft</label>
            </h2>
          </div>
          <p className="sub">
            Review the wording and verify every claim before sending.
          </p>
          <Textarea
            id="letter-draft"
            ref={editor}
            value={draft}
            disabled={busy}
            placeholder="Your letter will appear here. You can also start writing."
            onChange={(e) =>
              useWorkspaceStore.setState({
                draft: e.target.value,
                edited: true,
              })
            }
          />
          <p className="sub">
            {draft.trim() ? draft.trim().split(/\s+/u).length : 0} words ·{" "}
            {draft.length} characters
          </p>
          {draft.trim() && !busy && resume && (
            <LetterCheck
              draft={draft}
              resume={resume.text}
              job={job}
              title={title}
              company={company}
              onShow={showSentence}
            />
          )}
          {draft && (
            <div className="actions">
              <CopyActionButton text={draft} label="Copy letter" />
              <Button onClick={() => downloadLetterText(draft, title)}>
                Download TXT
              </Button>
              <ExportButton
                document={{
                  title: title || "Application",
                  label: "Cover letter",
                  sections: [{ heading: "", lines: [draft] }],
                }}
              />
              <Button
                disabled={busy}
                onClick={() => {
                  if (!edited || confirm("Clear your edited letter?")) {
                    useWorkspaceStore.setState({ draft: "", edited: false });
                    setNotice("Draft cleared.");
                  }
                }}
              >
                Clear draft
              </Button>
            </div>
          )}
          <p role="status">{notice}</p>
        </Reveal>
      </div>
    </>
  );
}
