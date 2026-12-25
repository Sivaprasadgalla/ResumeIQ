import { create } from "zustand";
import {
  INITIAL_SKILL_FILTERS,
  type SkillFilterState,
} from "@/features/analysis/selectors";
import type { ParsedResume } from "@/features/resume/validation";
import type {
  AnalysisErrorPayload,
  AnalysisReport,
  AnalysisStage,
} from "@/schemas/analysis";
import type { TailoredResult } from "@/schemas/tailored-resume";

export type WorkspaceState = {
  draft: string;
  edited: boolean;
  tailored: TailoredResult | null;
  tailoredEdited: boolean;
  tailoredNotes: string;
  historyWarning: string;
  file: File | null;
  pdfBusy: boolean;
  pdfProcessing: boolean;
  pdfError: string;
  parsedResume: ParsedResume | null;
  jobDescription: string;
  jobError: string;
  consent: boolean;
  consentError: string;
  analysisStage: AnalysisStage;
  analysisReport: AnalysisReport | null;
  analysisError: AnalysisErrorPayload | null;
  skillFilters: SkillFilterState;
  reviewedSuggestions: string[];
  setFile: (file: File | null) => void;
  setPdfBusy: (busy: boolean) => void;
  setPdfProcessing: (processing: boolean) => void;
  setPdfError: (error: string) => void;
  setParsedResume: (parsed: ParsedResume | null) => void;
  setJobDescription: (job: string) => void;
  setJobError: (error: string) => void;
  setConsent: (consent: boolean) => void;
  setConsentError: (error: string) => void;
  setAnalysisStage: (stage: AnalysisStage) => void;
  setAnalysisReport: (report: AnalysisReport | null) => void;
  setAnalysisError: (error: AnalysisErrorPayload | null) => void;
  setSkillFilters: (patch: Partial<SkillFilterState>) => void;
  resetSkillFilters: () => void;
  toggleReviewedSuggestion: (key: string) => void;
  clearAnalysis: () => void;
  clearPdf: () => void;
  resetWorkspace: () => void;
};

/** Work held only in this tab, which a reset would permanently discard. */
export function hasUnsavedWork(state: WorkspaceState) {
  return Boolean(
    state.draft.trim() ||
    state.tailored ||
    state.tailoredNotes.trim() ||
    state.file ||
    state.parsedResume ||
    state.jobDescription.trim(),
  );
}

/** Everything written for one analysis, which a new analysis replaces. */
const emptyOutputs = {
  draft: "",
  edited: false,
  tailored: null,
  tailoredEdited: false,
  tailoredNotes: "",
};

const initialState = {
  ...emptyOutputs,
  historyWarning: "",
  file: null,
  pdfBusy: false,
  pdfProcessing: false,
  pdfError: "",
  parsedResume: null,
  jobDescription: "",
  jobError: "",
  consent: false,
  consentError: "",
  analysisStage: "idle" as AnalysisStage,
  analysisReport: null,
  analysisError: null,
  skillFilters: { ...INITIAL_SKILL_FILTERS },
  reviewedSuggestions: [] as string[],
};

/**
 * Workspace state stays in memory. The separate, consent-gated history store
 * may save completed analysis reports in this browser's IndexedDB.
 */
export const useWorkspaceStore = create<WorkspaceState>((set) => ({
  ...initialState,
  setFile: (file) => set({ file }),
  setPdfBusy: (pdfBusy) => set({ pdfBusy }),
  setPdfProcessing: (pdfProcessing) => set({ pdfProcessing }),
  setPdfError: (pdfError) => set({ pdfError }),
  setParsedResume: (parsedResume) => set({ parsedResume }),
  setJobDescription: (jobDescription) => set({ jobDescription }),
  setJobError: (jobError) => set({ jobError }),
  setConsent: (consent) => set({ consent }),
  setConsentError: (consentError) => set({ consentError }),
  setAnalysisStage: (analysisStage) => set({ analysisStage }),
  setAnalysisReport: (analysisReport) =>
    set({
      analysisReport,
      ...emptyOutputs,
      skillFilters: { ...INITIAL_SKILL_FILTERS },
      reviewedSuggestions: [],
    }),
  setAnalysisError: (analysisError) => set({ analysisError }),
  setSkillFilters: (patch) =>
    set((state) => ({
      skillFilters: { ...state.skillFilters, ...patch },
    })),
  resetSkillFilters: () => set({ skillFilters: { ...INITIAL_SKILL_FILTERS } }),
  toggleReviewedSuggestion: (key) =>
    set((state) => {
      const exists = state.reviewedSuggestions.includes(key);
      return {
        reviewedSuggestions: exists
          ? state.reviewedSuggestions.filter((item) => item !== key)
          : [...state.reviewedSuggestions, key],
      };
    }),
  clearAnalysis: () =>
    set({
      analysisStage: "idle",
      analysisReport: null,
      ...emptyOutputs,
      analysisError: null,
      skillFilters: { ...INITIAL_SKILL_FILTERS },
      reviewedSuggestions: [],
    }),
  clearPdf: () =>
    set({
      file: null,
      pdfBusy: false,
      pdfProcessing: false,
      pdfError: "",
      parsedResume: null,
      analysisStage: "idle",
      analysisReport: null,
      ...emptyOutputs,
      analysisError: null,
      skillFilters: { ...INITIAL_SKILL_FILTERS },
      reviewedSuggestions: [],
    }),
  resetWorkspace: () =>
    set({
      ...initialState,
      skillFilters: { ...INITIAL_SKILL_FILTERS },
      reviewedSuggestions: [],
    }),
}));
