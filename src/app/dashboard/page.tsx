import { Dashboard } from "@/features/analysis/dashboard";
import { samples } from "@/features/analysis/sample-data";
export const metadata = { title: "Workspace overview" };
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; sample?: string }>;
}) {
  const params = await searchParams;
  return (
    <Dashboard
      empty={params.view === "guest"}
      sample={samples.find((s) => s.id === params.sample) ?? samples[0]}
    />
  );
}
