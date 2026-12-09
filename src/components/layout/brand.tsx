import Link from "next/link";
import { Layers2 } from "lucide-react";
export function Brand() {
  return (
    <Link href="/" className="brand" aria-label="ResumeIQ home">
      <span className="brand-mark">
        <Layers2 size={22} strokeWidth={2.2} />
      </span>
      <span className="brand-name">
        Resume<span>IQ</span>
      </span>
    </Link>
  );
}
