"use client";
import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useQuietMotion } from "@/components/ui/motion";
import { Button } from "@/components/ui/primitives";
import { duration, ease } from "@/lib/motion";
import type { ParsedResume } from "./validation";
export function ExtractionPanel({
  result,
  processing,
  retry,
}: {
  result: ParsedResume | null;
  processing: boolean;
  retry?(): void;
}) {
  const reduced = useQuietMotion();
  const [open, setOpen] = useState(false);
  const transition = { ease, duration: reduced ? 0 : duration.file };
  return (
    <>
      <div role="status" aria-live="polite">
        {processing && (
          <div className="mt-3 flex items-center gap-2">
            <span className="skeleton size-3 rounded-full" aria-hidden="true" />
            Extracting text…
          </div>
        )}
        {result && (
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={transition}
            className="mt-3"
          >
            Text extracted · {result.pageCount}{" "}
            {result.pageCount === 1 ? "page" : "pages"} ·{" "}
            {result.characterCount.toLocaleString("en-US")} characters
          </motion.p>
        )}
      </div>
      {retry && (
        <motion.div
          className="mt-2"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={transition}
        >
          <Button type="button" onClick={retry}>
            Retry processing
          </Button>
        </motion.div>
      )}
      {result && (
        <>
          {result.warnings.map((w) => (
            <p key={w}>{w}</p>
          ))}
          <Button
            type="button"
            className="mt-2"
            aria-expanded={open}
            onClick={() => setOpen(!open)}
          >
            {open ? "Hide extracted text" : "Preview extracted text"}
          </Button>
          <AnimatePresence>
            {open && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={transition}
                className="overflow-hidden"
              >
                <pre
                  className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap break-words rounded-lg border border-border p-3 font-sans text-sm"
                  tabIndex={0}
                  aria-label="Extracted resume text"
                >
                  {result.text}
                </pre>
              </motion.div>
            )}
          </AnimatePresence>
        </>
      )}
    </>
  );
}
