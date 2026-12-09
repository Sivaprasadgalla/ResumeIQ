import { Skeleton } from "@/components/ui/primitives";
export default function Loading() {
  return (
    <div role="status" aria-label="Loading workspace">
      <Skeleton className="sk-heading" />
      <Skeleton className="sk-banner" />
      <div className="stats">
        {[1, 2, 3, 4].map((i) => (
          <Skeleton className="sk-stat" key={i} />
        ))}
      </div>
    </div>
  );
}
