"use client";

import { FileSearch } from "lucide-react";
import { Reveal } from "@/components/ui/motion";
import { NewAnalysis } from "@/components/ui/primitives";
import { useWorkspaceStore } from "@/stores/workspace-store";

export function EmptyAnalysisState({
  title = "No active analysis in this tab",
  description = "Complete an analysis to view tailored insights here. Source files, extracted resume text, job descriptions and letters stay in tab memory; completed reports are saved in browser history until deleted.",
}: {
  title?: string;
  description?: string;
}) {
  const analysisStage = useWorkspaceStore((s) => s.analysisStage);
  const analysisError = useWorkspaceStore((s) => s.analysisError);

  const stageNote =
    analysisStage === "cancelled"
      ? "Your previous analysis request was cancelled before completing."
      : analysisStage === "failed" && analysisError
        ? analysisError.message
        : "";

  return (
    <Reveal className="card empty">
      <FileSearch size={36} aria-hidden="true" />
      <h2>{title}</h2>
      <p className="empty-desc">{description}</p>
      {stageNote && (
        <p className="sub" role="status">
          {stageNote}
        </p>
      )}
      <div className="actions">
        <NewAnalysis />
      </div>
    </Reveal>
  );
}
