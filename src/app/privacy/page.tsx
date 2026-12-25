import Link from "next/link";
import { Reveal } from "@/components/ui/motion";
import { Brand } from "@/components/layout/brand";
export const metadata = { title: "Workspace privacy" };
export default function Privacy() {
  return (
    <Reveal as="main" kind="page" className="public-page">
      <Brand />
      <section className="card privacy-page">
        <h1>Workspace privacy</h1>
        <h2>PDF extraction</h2>
        <p>
          Selecting a PDF uploads it to the ResumeIQ server. A temporary worker
          reads its text layer in memory. Images are not transcribed. Check the
          preview for missing text or incorrect reading order.
        </p>
        <h2>External processing</h2>
        <p>
          Analysis, resume tailoring and letter generation each require consent.
          The server sends resume text and the job description. For a tailored
          resume it also sends unmet requirements and any facts you add. For
          letters it also sends supporting excerpts, the recipient details and
          your settings. Common email addresses and phone numbers are masked.
          Names, addresses and identifying career details may remain.
        </p>
        <p>
          The processing provider may use unpaid-service inputs and outputs to
          improve products, and human reviewers may process them under the
          applicable terms. Use synthetic or non-personal source material with
          the unpaid service. The provider instructs users to exclude personal,
          sensitive and confidential information.{" "}
          <a
            className="underline"
            href="https://ai.google.dev/gemini-api/terms"
          >
            Read the external service terms
          </a>
          .
        </p>
        <h2>This tab and device</h2>
        <p>
          The original file, extracted text, job description, tailored resume
          and edited letter live in tab memory. Contact details are added to the
          tailored resume in this browser. Completed analyses are automatically
          saved in this browser&apos;s IndexedDB, up to 10 reports. Reports may
          include evidence excerpts, and a one-way fingerprint of the extracted
          resume and job description is saved to reuse a matching result. The
          original file, extracted resume text and full job description are not
          saved. Other users of the same browser profile may access saved
          reports. Delete individual reports or clear all history in Settings.
          Clearing this site&apos;s browser data also removes them.
        </p>
        <p>Appearance preferences are stored locally.</p>
        <h2>Exports and operational data</h2>
        <p>
          PDF, Word and text downloads are created on this device. Downloaded
          files and clipboard copies remain under your control after clearing
          the workspace. Abuse protection can store temporary keyed identifiers,
          counters and request locks. Shared storage does not retain source
          documents, tailored resumes, letters or analysis results.
        </p>
        <h2>Interpreting results</h2>
        <p>
          Compatibility scores estimate alignment with supplied requirements.
          Check quotations and letter claims before applying.
        </p>
        <Link className="btn" href="/dashboard">
          Back to overview
        </Link>
      </section>
    </Reveal>
  );
}
