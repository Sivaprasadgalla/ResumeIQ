import { Reveal } from "@/components/ui/motion";
import Link from "next/link";
import { Brand } from "@/components/layout/brand";
import { Card } from "@/components/ui/primitives";
export const metadata = { title: "Workspace privacy" };
export default function Privacy() {
  return (
    <Reveal as="main" kind="page" className="public-page">
      <Brand />
      <Card className="privacy-page">
        <h1>Workspace privacy</h1>
        <h2>Résumé and job description</h2>
        <p>
          Both stay in this browser tab. The form checks your inputs locally.
          Leaving the form or refreshing clears them.
        </p>
        <h2>Sample analyses</h2>
        <p>
          All dashboard examples use fictional roles and synthetic results. No
          AI provider receives your inputs in this version.
        </p>
        <h2>Appearance preferences</h2>
        <p>
          Your browser stores your chosen appearance and colour palette locally
          so they apply on your next visit.
        </p>
        <Link className="btn" href="/dashboard">
          Back to overview
        </Link>
      </Card>
    </Reveal>
  );
}
