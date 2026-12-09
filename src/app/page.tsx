import { Reveal } from "@/components/ui/motion";
import Link from "next/link";
import { ArrowRight, FlaskConical } from "lucide-react";
import { Brand } from "@/components/layout/brand";
import { Contours } from "@/features/analysis/dashboard";
export default function Home() {
  return (
    <Reveal as="main" kind="page" className="public-page">
      <Brand />
      <section className="landing-hero">
        <Contours />
        <div>
          <h1>Find where your résumé fits.</h1>
          <p>
            Explore how a résumé matches a role, from individual skills to
            overall compatibility.
          </p>
          <div className="actions">
            <Link className="btn accent-btn" href="/dashboard?view=guest">
              Launch workspace <ArrowRight size={16} />
            </Link>
            <Link className="btn transparent-btn" href="/dashboard">
              <FlaskConical size={16} />
              Explore sample
            </Link>
          </div>
        </div>
      </section>
      <Link className="text-link" href="/privacy">
        Workspace privacy
      </Link>
    </Reveal>
  );
}
