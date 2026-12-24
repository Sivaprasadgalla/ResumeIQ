import { SavedView } from "@/features/history/history-view";
export const metadata = { title: "Saved report" };
export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return <SavedView id={(await params).id} />;
}
