import "./tools.css";
import { Shell } from "@/components/layout/shell";
import { RestoreAnalysis } from "@/features/history/restore-analysis";
export const metadata = { robots: { index: false, follow: false } };
export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Shell>
      <RestoreAnalysis />
      {children}
    </Shell>
  );
}
