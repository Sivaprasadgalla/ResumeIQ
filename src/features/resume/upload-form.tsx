"use client";
import { useRef, useState, type FormEvent } from "react";
import {
  AlignLeft,
  ArrowRight,
  CheckCircle2,
  FileText,
  LockKeyhole,
} from "lucide-react";
import { Reveal } from "@/components/ui/motion";
import { Button, Textarea } from "@/components/ui/primitives";
import { FileUpload } from "@/components/ui/file-upload";
import {
  formatSize,
  MAX_JOB_CHARS,
  validateJob,
  validatePdf,
} from "./validation";
export function UploadForm() {
  const [file, setFile] = useState<File | null>(null);
  const [pdfError, setPdfError] = useState("");
  const [job, setJob] = useState("");
  const [jobError, setJobError] = useState("");
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const version = useRef(0);
  async function select(files: File[]) {
    const request = ++version.current;
    setReady(false);
    setFile(null);
    setPdfError("");
    setBusy(true);
    const error =
      files.length === 1
        ? await validatePdf(files[0])
        : "Choose one PDF at a time.";
    if (request !== version.current) return;
    setBusy(false);
    setPdfError(error);
    if (!error) setFile(files[0]);
  }
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const pdf = file
      ? ""
      : pdfError || "Choose a résumé PDF before continuing.";
    const jd = validateJob(job);
    setPdfError(pdf);
    setJobError(jd);
    setReady(!pdf && !jd);
    if (pdf || jd)
      document.getElementById(pdf ? "choose-pdf" : "job-description")?.focus();
  }
  return (
    <form onSubmit={submit} noValidate>
      <div className="form-grid">
        <Reveal className="card form-card">
          <div className="form-heading">
            <span className="field-icon">
              <FileText size={19} />
            </span>
            <h2>Résumé PDF</h2>
          </div>
          <p className="sub">Choose the résumé you want to compare.</p>
          <FileUpload
            file={file}
            size={file ? formatSize(file.size) : ""}
            error={pdfError}
            busy={busy}
            onSelect={select}
            onRemove={() => {
              ++version.current;
              setFile(null);
              setReady(false);
              setPdfError("");
              document.getElementById("choose-pdf")?.focus();
            }}
          />
        </Reveal>
        <Reveal className="card form-card">
          <div className="form-heading">
            <span className="field-icon">
              <AlignLeft size={19} />
            </span>
            <h2>
              <label htmlFor="job-description">Job description</label>
            </h2>
          </div>
          <p id="job-help" className="sub">
            Include the role, responsibilities, and requirements.
          </p>
          <Textarea
            id="job-description"
            value={job}
            placeholder="Paste the job description here…"
            maxLength={MAX_JOB_CHARS}
            aria-invalid={!!jobError}
            aria-describedby={
              "job-help job-count" + (jobError ? " job-error" : "")
            }
            onChange={(e) => {
              setJob(e.target.value);
              setReady(false);
              if (jobError) setJobError(validateJob(e.target.value));
            }}
          />
          <p id="job-count" className="count">
            {job.length === MAX_JOB_CHARS ? "Character limit reached · " : ""}
            {job.length.toLocaleString("en-US")} / 15,000 characters
          </p>
          {jobError && (
            <p className="error" role="alert" id="job-error">
              {jobError}
            </p>
          )}
        </Reveal>
      </div>
      <div className="privacy-note">
        <LockKeyhole size={19} />
        <div>
          <strong>Private to this tab</strong>
          <p>
            Your PDF and job description stay in your browser. Leaving this form
            clears both.
          </p>
        </div>
      </div>
      <div className="form-footer">
        <p>
          Input validation is available now. AI processing comes in a later
          phase.
        </p>
        <Button type="submit" className="primary" disabled={busy}>
          Analyze résumé
          <ArrowRight size={16} />
        </Button>
      </div>
      <div role="status" aria-live="polite">
        {ready && (
          <div className="success">
            <CheckCircle2 size={19} />
            <span>
              Your inputs are valid. AI analysis will be available in a later
              phase.
            </span>
          </div>
        )}
      </div>
    </form>
  );
}
