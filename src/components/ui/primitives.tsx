import { Reveal } from "./motion";
import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { FileSearch, Plus } from "lucide-react";
import { cn } from "@/lib/utils";
export function Button({ className, ...props }: ComponentProps<"button">) {
  return <button className={cn("btn", className)} {...props} />;
}
export function Input(props: ComponentProps<"input">) {
  return <input {...props} />;
}
export function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return <textarea className={cn("textarea", className)} {...props} />;
}
export function Card({ className, ...props }: ComponentProps<"section">) {
  return <section className={cn("card", className)} {...props} />;
}
export function Badge({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return <span className={cn("badge", className)}>{children}</span>;
}
export function PageHeader({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children?: ReactNode;
}) {
  return (
    <Reveal as="header" kind="page" className="page-header">
      <div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {children}
    </Reveal>
  );
}
export function NewAnalysis() {
  return (
    <Link className="btn primary" href="/dashboard/analyze">
      <Plus size={17} />
      New analysis
    </Link>
  );
}
export function EmptyState() {
  return (
    <Reveal className="card empty">
      <FileSearch size={36} />
      <h2>Your workspace is ready</h2>
      <p>
        Start with a résumé and a job description, or explore a sample match.
      </p>
      <div className="actions">
        <NewAnalysis />
        <Link className="btn" href="/dashboard?view=sample">
          Explore sample data
        </Link>
      </div>
    </Reveal>
  );
}
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cn("skeleton", className)} />;
}
