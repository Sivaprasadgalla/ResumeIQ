"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { latestSavedAnalysis } from "@/features/history/storage";
import { useWorkspaceStore } from "@/stores/workspace-store";

export function RestoreAnalysis() {
  const pathname = usePathname();

  useEffect(() => {
    if (pathname === "/dashboard/analyze") return;
    let active = true;

    void latestSavedAnalysis()
      .then((report) => {
        if (active && report && !useWorkspaceStore.getState().analysisReport) {
          useWorkspaceStore.getState().setAnalysisReport(report);
        }
      })
      .catch(() => {
        // Local history is optional; keep the dashboard usable if storage fails.
      });

    return () => {
      active = false;
    };
  }, [pathname]);

  return null;
}
