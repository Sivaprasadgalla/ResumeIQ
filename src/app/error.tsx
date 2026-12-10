"use client";
import Link from "next/link";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="public-page">
      <section className="card privacy-page">
        <h1>Unable to open this page</h1>
        <p>
          Your current session may still be available. Retry or return to the
          workspace.
        </p>
        <div className="actions">
          <button className="btn primary" onClick={reset}>
            Try again
          </button>
          <Link className="btn" href="/dashboard">
            Workspace overview
          </Link>
        </div>
      </section>
    </main>
  );
}
