import Link from "next/link";
import { Brand } from "@/components/layout/brand";
export default function NotFound() {
  return (
    <main className="public-page">
      <Brand />
      <section className="card privacy-page">
        <p className="sub">404</p>
        <h1>Page not found</h1>
        <p>
          This workspace link may be incomplete. Open the overview to continue.
        </p>
        <Link className="btn primary" href="/dashboard">
          Open workspace
        </Link>
      </section>
    </main>
  );
}
