import { notFound } from "next/navigation";
import Link from "next/link";
import { Clock3 } from "lucide-react";
import { Reveal } from "@/components/ui/motion";
const tools: Record<string, string> = {
  results: "Results",
  skills: "Skill insights",
  optimizer: "Résumé optimizer",
  "cover-letter": "Cover letters",
  history: "Analysis history",
};
export function generateStaticParams() {
  return Object.keys(tools).map((tool) => ({ tool }));
}
export const dynamicParams = false;
export default async function Tool({
  params,
}: {
  params: Promise<{ tool: string }>;
}) {
  const { tool } = await params;
  if (!Object.hasOwn(tools, tool)) notFound();
  return (
    <Reveal kind="page" className="card empty">
      <Clock3 size={32} />
      <h1>{tools[tool]}</h1>
      <p>This workspace tool is coming in a later phase.</p>
      <Link className="btn" href="/dashboard">
        Back to overview
      </Link>
    </Reveal>
  );
}
