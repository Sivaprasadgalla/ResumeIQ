import { HistoryPanel } from "@/features/history/history-view";
import { PageHeader } from "@/components/ui/primitives";
export default function Page() {
  return (
    <>
      <PageHeader
        title="Analysis history"
        description="Revisit analysis reports saved in this browser."
      />
      <HistoryPanel />
    </>
  );
}
