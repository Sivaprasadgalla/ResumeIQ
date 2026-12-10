import { SavedView } from "@/features/history/history-view";
export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return <SavedView id={(await params).id} />;
}
