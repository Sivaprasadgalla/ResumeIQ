"use client";

import { useEffect, useRef, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { AlignLeft, ArrowRight, FileText, LockKeyhole, X } from "lucide-react";
import { Reveal, useQuietMotion } from "@/components/ui/motion";
import { Button, Textarea } from "@/components/ui/primitives";
import { FileUpload } from "@/components/ui/file-upload";
import { duration, ease } from "@/lib/motion";
import { useWorkspaceStore } from "@/stores/workspace-store";
import type { AnalysisStage } from "@/schemas/analysis";
import {
  formatSize,
  MAX_JOB_CHARS,
  validateJob,
  validatePdf,
  parsedSchema,
  parseFailureSchema,
  prepareInputs,
} from "./validation";
import {
  findMatchingAnalysis,
  fingerprintAnalysisInputs,
  saveReport,
} from "@/features/history/storage";
import { ExtractionPanel } from "./extraction-panel";
import { ClientAnalysisError, requestAnalysisStream } from "./analysis-stream";

const ACTIVE_STAGES = new Set<AnalysisStage>([
  "validating",
  "requesting",
  "receiving",
  "validating_results",
  "calculating_score",
]);

export function UploadForm() {
  const file = useWorkspaceStore((s) => s.file);
  const pdfBusy = useWorkspaceStore((s) => s.pdfBusy);
  const pdfProcessing = useWorkspaceStore((s) => s.pdfProcessing);
  const pdfError = useWorkspaceStore((s) => s.pdfError);
  const parsedResume = useWorkspaceStore((s) => s.parsedResume);
  const jobDescription = useWorkspaceStore((s) => s.jobDescription);
  const jobError = useWorkspaceStore((s) => s.jobError);
  const consent = useWorkspaceStore((s) => s.consent);
  const consentError = useWorkspaceStore((s) => s.consentError);
  const analysisStage = useWorkspaceStore((s) => s.analysisStage);
  const analysisError = useWorkspaceStore((s) => s.analysisError);

  const setFile = useWorkspaceStore((s) => s.setFile);
  const setPdfBusy = useWorkspaceStore((s) => s.setPdfBusy);
  const setPdfProcessing = useWorkspaceStore((s) => s.setPdfProcessing);
  const setPdfError = useWorkspaceStore((s) => s.setPdfError);
  const setParsedResume = useWorkspaceStore((s) => s.setParsedResume);
  const setJobDescription = useWorkspaceStore((s) => s.setJobDescription);
  const setJobError = useWorkspaceStore((s) => s.setJobError);
  const setConsent = useWorkspaceStore((s) => s.setConsent);
  const setConsentError = useWorkspaceStore((s) => s.setConsentError);
  const setAnalysisStage = useWorkspaceStore((s) => s.setAnalysisStage);
  const setAnalysisReport = useWorkspaceStore((s) => s.setAnalysisReport);
  const setAnalysisError = useWorkspaceStore((s) => s.setAnalysisError);
  const clearAnalysis = useWorkspaceStore((s) => s.clearAnalysis);
  const clearPdf = useWorkspaceStore((s) => s.clearPdf);

  const router = useRouter();
  const reduced = useQuietMotion();
  const pdfController = useRef<AbortController | null>(null);
  const analysisController = useRef<AbortController | null>(null);
  const analysisSequence = useRef(0);

  useEffect(() => {
    return () => {
      pdfController.current?.abort();
      analysisController.current?.abort();
      const state = useWorkspaceStore.getState();
      if (state.pdfBusy || state.pdfProcessing) {
        state.setPdfBusy(false);
        state.setPdfProcessing(false);
      }
      if (ACTIVE_STAGES.has(state.analysisStage)) {
        state.setAnalysisStage("cancelled");
      }
    };
  }, []);

  const isAnalyzing = ACTIVE_STAGES.has(analysisStage);

  function abortActiveAnalysis(nextStage?: "cancelled") {
    analysisSequence.current += 1;
    analysisController.current?.abort();
    analysisController.current = null;
    if (nextStage === "cancelled") {
      setAnalysisReport(null);
      setAnalysisError(null);
      setAnalysisStage("cancelled");
    }
  }

  async function select(files: File[]) {
    abortActiveAnalysis();
    clearAnalysis();
    pdfController.current?.abort();
    const request = new AbortController();
    pdfController.current = request;

    setParsedResume(null);
    setPdfProcessing(false);
    setFile(null);
    setPdfError("");
    setPdfBusy(true);

    const error =
      files.length === 1
        ? await validatePdf(files[0])
        : "Choose one PDF at a time.";
    if (request.signal.aborted) return;

    setPdfBusy(false);
    setPdfError(error);
    if (error) return;

    const selected = files[0];
    setFile(selected);
    setPdfProcessing(true);

    try {
      const form = new FormData();
      form.append("file", selected);
      const response = await fetch("/api/v1/resume/parse", {
        method: "POST",
        body: form,
        signal: request.signal,
      });
      const payload: unknown = await response.json();
      if (request.signal.aborted) return;

      if (!response.ok) {
        const failure = parseFailureSchema.safeParse(payload);
        setPdfError(
          failure.success
            ? failure.data.error.message
            : "Processing failed. Try again.",
        );
        return;
      }

      setParsedResume(parsedSchema.parse(payload));
    } catch {
      if (!request.signal.aborted) {
        setPdfError("Processing failed. Check your connection and try again.");
      }
    } finally {
      if (!request.signal.aborted) setPdfProcessing(false);
    }
  }

  async function executeAnalysis() {
    if (pdfBusy || pdfProcessing || isAnalyzing) return;

    const pdf = parsedResume
      ? ""
      : pdfError || "Choose a resume PDF before continuing.";
    const jd = validateJob(jobDescription);
    const consentMsg = consent
      ? ""
      : "Confirm external processing before analysing.";

    setPdfError(pdf);
    setJobError(jd);
    setConsentError(consentMsg);

    if (pdf || jd || consentMsg || !parsedResume) {
      const targetId = pdf
        ? "choose-pdf"
        : jd
          ? "job-description"
          : "ai-consent";
      document.getElementById(targetId)?.focus();
      return;
    }

    const inputs = prepareInputs(parsedResume, jobDescription);
    const currentSeq = ++analysisSequence.current;
    analysisController.current?.abort();
    const controller = new AbortController();
    analysisController.current = controller;

    setAnalysisReport(null);
    setAnalysisError(null);
    setAnalysisStage("validating");
    useWorkspaceStore.setState({ historyWarning: "" });

    try {
      let inputFingerprint: string | undefined;
      try {
        const lookup = await Promise.race([
          (async () => {
            inputFingerprint = await fingerprintAnalysisInputs(
              parsedResume.text,
              inputs.jobDescription,
            );
            return {
              timedOut: false as const,
              report: await findMatchingAnalysis(inputFingerprint),
            };
          })(),
          new Promise<{ timedOut: true; report: null }>((resolve) =>
            setTimeout(() => resolve({ timedOut: true, report: null }), 2000),
          ),
        ]);
        const cachedReport = lookup.report;
        if (lookup.timedOut) {
          useWorkspaceStore.setState({
            historyWarning:
              "Local history took too long to check. Continuing with a new analysis.",
          });
        }
        if (
          analysisSequence.current !== currentSeq ||
          controller.signal.aborted
        ) {
          return;
        }
        if (cachedReport) {
          setAnalysisReport(cachedReport);
          setAnalysisError(null);
          setAnalysisStage("completed");
          router.push("/dashboard/results");
          return;
        }
      } catch {
        useWorkspaceStore.setState({
          historyWarning:
            "Local history could not be checked. Continuing with a new analysis.",
        });
      }

      const report = await requestAnalysisStream({
        resumeText: inputs.resumeText,
        jobDescription: inputs.jobDescription,
        consent: true,
        signal: controller.signal,
        onStage: (stage) => {
          if (
            analysisSequence.current === currentSeq &&
            !controller.signal.aborted
          ) {
            setAnalysisStage(stage);
          }
        },
      });

      if (
        analysisSequence.current !== currentSeq ||
        controller.signal.aborted
      ) {
        return;
      }

      setAnalysisReport(report);
      void saveReport(report, inputFingerprint).catch(() =>
        useWorkspaceStore.setState({
          historyWarning:
            "The report is available in this tab. Browser history could not save it.",
        }),
      );
      setAnalysisError(null);
      setAnalysisStage("completed");
      router.push("/dashboard/results");
    } catch (err) {
      if (
        analysisSequence.current !== currentSeq ||
        controller.signal.aborted
      ) {
        return;
      }

      if (err instanceof ClientAnalysisError) {
        if (err.payload.code === "cancelled") {
          setAnalysisError(null);
          setAnalysisStage("cancelled");
        } else {
          setAnalysisError(err.payload);
          setAnalysisStage("failed");
        }
        return;
      }

      setAnalysisError({
        code: "provider_unavailable",
        message: "Analysis failed. Check your connection and try again.",
        retryable: true,
      });
      setAnalysisStage("failed");
    }
  }

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    void executeAnalysis();
  }

  const transition = { ease, duration: reduced ? 0 : duration.file };

  return (
    <form onSubmit={submit} noValidate>
      <div className="form-grid">
        <Reveal className="card form-card">
          <div className="form-heading">
            <span className="field-icon">
              <FileText size={19} />
            </span>
            <h2>Resume PDF</h2>
          </div>
          <p className="sub">
            Selecting a PDF sends it to ResumeIQ for temporary text extraction.
          </p>
          <FileUpload
            file={file}
            size={file ? formatSize(file.size) : ""}
            error={pdfError}
            busy={pdfBusy}
            onSelect={select}
            onRemove={() => {
              abortActiveAnalysis();
              pdfController.current?.abort();
              clearPdf();
              document.getElementById("choose-pdf")?.focus();
            }}
          />
          <ExtractionPanel
            key={parsedResume ? "completed" : "pending"}
            result={parsedResume}
            processing={pdfProcessing}
            retry={file && pdfError ? () => select([file]) : undefined}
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
            disabled={isAnalyzing}
            id="job-description"
            value={jobDescription}
            placeholder="Paste the job description here…"
            maxLength={MAX_JOB_CHARS}
            aria-invalid={!!jobError}
            aria-describedby={
              "job-help job-count" + (jobError ? " job-error" : "")
            }
            onChange={(e) => {
              setJobDescription(e.target.value);
              if (analysisStage !== "idle" && !isAnalyzing) clearAnalysis();
              if (jobError) setJobError(validateJob(e.target.value));
            }}
          />
          <p id="job-count" className="count">
            {jobDescription.length === MAX_JOB_CHARS
              ? "Character limit reached · "
              : ""}
            {jobDescription.length.toLocaleString("en-US")} / 15,000 characters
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
          <strong>Temporary in-memory workspace</strong>
          <p>
            ResumeIQ extracts text in memory and masks common email and phone
            identifiers before analysis. Source documents stay in tab memory;
            completed reports are saved in browser history until deleted.
          </p>
        </div>
      </div>

      <div className="consent-box">
        <label className="consent-label" htmlFor="ai-consent">
          <input
            id="ai-consent"
            type="checkbox"
            checked={consent}
            aria-invalid={!!consentError}
            aria-describedby={consentError ? "consent-error" : undefined}
            onChange={(e) => {
              setConsent(e.target.checked);
              if (e.target.checked && consentError) setConsentError("");
            }}
          />
          <span>
            Send the contact-masked resume text and job description to an
            external processing service for compatibility analysis. Use
            synthetic or non-personal information with the unpaid service.{" "}
            <Link href="/privacy" className="underline">
              Privacy information
            </Link>
          </span>
        </label>
        {consentError && (
          <p id="consent-error" className="error" role="alert">
            {consentError}
          </p>
        )}
      </div>

      <div className="form-footer">
        <p>
          Review your extracted text and consent to external processing before
          analysing.
        </p>
        <div className="actions">
          {isAnalyzing && (
            <Button
              type="button"
              onClick={() => abortActiveAnalysis("cancelled")}
            >
              <X size={15} />
              Cancel analysis
            </Button>
          )}
          <Button
            type="submit"
            className="primary"
            disabled={pdfBusy || pdfProcessing || isAnalyzing}
          >
            {analysisStage === "validating"
              ? "Checking saved analyses…"
              : isAnalyzing
                ? "Analysing…"
                : "Analyse resume"}
            <ArrowRight size={16} />
          </Button>
        </div>
      </div>

      <div role="status" aria-live="polite">
        <AnimatePresence mode="wait">
          {isAnalyzing && (
            <motion.div
              key="analysing"
              className="analysis-status"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={transition}
            >
              <span
                className="skeleton size-3 rounded-full"
                aria-hidden="true"
              />
              <span>
                {analysisStage === "validating"
                  ? "Checking saved analyses…"
                  : "Analysing…"}
              </span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {analysisStage === "cancelled" && (
        <motion.div
          className="analysis-feedback"
          role="status"
          aria-live="polite"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={transition}
        >
          <p className="sub">Analysis cancelled.</p>
          <Button
            type="button"
            className="mt-2"
            onClick={() => void executeAnalysis()}
          >
            Retry analysis
          </Button>
        </motion.div>
      )}

      {analysisStage === "failed" && analysisError && (
        <motion.div
          className="analysis-feedback"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={transition}
        >
          <p className="error" role="alert">
            {analysisError.message}
          </p>
          {analysisError.retryable && (
            <Button
              type="button"
              className="mt-2"
              onClick={() => void executeAnalysis()}
            >
              Retry analysis
            </Button>
          )}
        </motion.div>
      )}
    </form>
  );
}
