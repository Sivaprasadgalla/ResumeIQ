import { PageHeader } from "@/components/ui/primitives";
import { MyWorkspaceView } from "@/features/analysis/my-workspace";
export const metadata = { title: "Workspace overview" };
export default function Page() {
  return (
    <>
      <PageHeader
        title="Workspace overview"
        description="Your latest analysis and saved reports."
      />
      <MyWorkspaceView />
    </>
  );
}
