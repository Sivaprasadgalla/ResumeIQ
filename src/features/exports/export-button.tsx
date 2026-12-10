"use client";
import { useState } from "react";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/primitives";
import type { ExportDocument } from "./documents";
export function ExportButton({
  document: doc,
  label = "Download PDF",
}: {
  document: ExportDocument;
  label?: string;
}) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  return (
    <div>
      <Button
        type="button"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setError("");
          try {
            const { exportPdf } = await import("./pdf");
            await exportPdf(doc);
          } catch {
            setError("PDF export failed. Try again.");
          } finally {
            setBusy(false);
          }
        }}
      >
        <Download size={15} />
        {busy ? "Preparing PDF…" : label}
      </Button>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
