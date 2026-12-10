"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check, Copy } from "lucide-react";
import { useQuietMotion } from "@/components/ui/motion";
import { Button } from "@/components/ui/primitives";
import { duration, ease } from "@/lib/motion";
import { copyPlainText } from "./selectors";

export function CopyActionButton({
  text,
  label,
  copiedLabel = "Copied",
  className,
  writeText,
}: {
  text: string;
  label: string;
  copiedLabel?: string;
  className?: string;
  writeText?: (value: string) => Promise<void>;
}) {
  const reduced = useQuietMotion();
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  async function handleCopy() {
    setCopyError("");
    const result = await copyPlainText(text, writeText);
    if (!result.ok) {
      setCopied(false);
      setCopyError(result.message);
      return;
    }
    setCopied(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="copy-action-wrap">
      <Button
        type="button"
        className={className}
        onClick={() => void handleCopy()}
        aria-label={copied ? copiedLabel : label}
      >
        <AnimatePresence mode="wait" initial={false}>
          {copied ? (
            <motion.span
              key="copied"
              className="copy-inner"
              initial={reduced ? false : { opacity: 0, y: 2 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -2 }}
              transition={{ ease, duration: reduced ? 0 : duration.copy }}
            >
              <Check size={14} aria-hidden="true" />
              <span>{copiedLabel}</span>
            </motion.span>
          ) : (
            <motion.span
              key="idle"
              className="copy-inner"
              initial={reduced ? false : { opacity: 0, y: 2 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -2 }}
              transition={{ ease, duration: reduced ? 0 : duration.copy }}
            >
              <Copy size={14} aria-hidden="true" />
              <span>{label}</span>
            </motion.span>
          )}
        </AnimatePresence>
      </Button>
      <span className="sr-only" role="status" aria-live="polite">
        {copied ? `${copiedLabel} to clipboard.` : ""}
      </span>
      {copyError && (
        <p className="error copy-error" role="alert">
          {copyError}
        </p>
      )}
    </div>
  );
}
