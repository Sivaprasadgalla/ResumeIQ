import Link from "next/link";
import { ArrowRight, ListChecks, PencilLine, TextSearch } from "lucide-react";
import { Brand } from "@/components/layout/brand";
import styles from "./home.module.css";

export const metadata = {
  ...(process.env.SITE_URL
    ? { alternates: { canonical: new URL("/", process.env.SITE_URL).href } }
    : {}),
};

export default function Home() {
  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <Brand />
        <Link href="/privacy">Workspace privacy</Link>
      </header>
      <main>
        <section className={styles.hero}>
          <div className={styles.intro}>
            <h1>How does your resume fit the role?</h1>
            <p>
              Compare your resume with a job description to see where your
              experience matches and which details deserve a closer look.
            </p>
            <Link className={styles.launch} href="/dashboard">
              Launch workspace <ArrowRight size={18} aria-hidden="true" />
            </Link>
          </div>
          <div className={styles.art} aria-hidden="true">
            <div className={styles.backSheet} />
            <div className={styles.sheet}>
              <div className={styles.paperTitle} />
              <div className={styles.lines} />
              <div className={styles.highlight} />
              <div className={styles.lines} />
              <div className={styles.highlight} />
              <div className={styles.lines} />
            </div>
          </div>
        </section>
        <section className={styles.features} aria-label="Workspace tools">
          <article>
            <TextSearch aria-hidden="true" />
            <h2>Find the evidence</h2>
            <p>See which lines in your resume support each match.</p>
          </article>
          <article>
            <ListChecks aria-hidden="true" />
            <h2>Review skill gaps</h2>
            <p>
              Spot requirements your resume covers only partly or leaves out.
            </p>
          </article>
          <article>
            <PencilLine aria-hidden="true" />
            <h2>Refine your wording</h2>
            <p>
              Turn your experience into clearer, more specific resume bullets.
            </p>
          </article>
        </section>
      </main>
    </div>
  );
}
