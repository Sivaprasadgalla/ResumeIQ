"use client";
import Link from "next/link";
import { useState } from "react";
import { useTheme } from "next-themes";
import { Appearance, resetPalette } from "@/components/layout/appearance";
import { Button, PageHeader } from "@/components/ui/primitives";
import { Reveal } from "@/components/ui/motion";
import { HistoryPanel } from "@/features/history/history-view";
import { useWorkspaceStore } from "@/stores/workspace-store";
import { version } from "../../../package.json";
export function SettingsView() {
  const { setTheme } = useTheme(),
    [status, setStatus] = useState("");
  function resetAppearance() {
    resetPalette();
    setTheme("system");
    setStatus("Appearance reset to System and Neutral.");
  }
  return (
    <>
      <PageHeader
        title="Workspace settings"
        description="Manage the appearance and privacy of your guest workspace."
      />
      <Reveal className="card form-card tool-card">
        <h2>Appearance</h2>
        <p className="sub">
          Choose a theme and colour palette for this browser.
        </p>
        <div className="actions">
          <Appearance />
          <Button onClick={resetAppearance}>Reset appearance</Button>
        </div>
      </Reveal>
      <HistoryPanel />
      <Reveal className="card form-card tool-card mt-4">
        <h2>Workspace and privacy</h2>
        <p>
          Clearing this tab removes the current resume, job description,
          analysis, tailored resume and letter. Saved reports have separate
          deletion controls above.
        </p>
        <div className="actions">
          <Button
            onClick={() => {
              if (
                confirm(
                  "Clear the current resume, analysis, tailored resume and letter?",
                )
              ) {
                useWorkspaceStore.getState().resetWorkspace();
                setStatus("Workspace cleared.");
              }
            }}
          >
            Clear current workspace
          </Button>
          <Button
            onClick={() => {
              if (
                confirm(
                  "Reset theme and palette? Saved reports will remain until you delete them.",
                )
              ) {
                try {
                  resetAppearance();
                  setStatus("Application preferences reset.");
                } catch {
                  setStatus("Browser preferences could not be reset.");
                }
              }
            }}
          >
            Reset application preferences
          </Button>
        </div>
      </Reveal>
      <Reveal className="card form-card tool-card mt-4">
        <h2>About ResumeIQ</h2>
        <p>
          Version {version}. Compatibility combines skills (40%), experience
          (30%), keywords (20%) and qualifications (10%). Inapplicable
          categories redistribute their weight. The estimate depends on the
          evidence provided.
        </p>
        <p>
          An external service receives contact-masked source text after you
          consent to analysis, resume tailoring or letter generation.
        </p>
        <Link className="btn" href="/privacy">
          Privacy policy
        </Link>
      </Reveal>
      <p role="status">{status}</p>
    </>
  );
}
