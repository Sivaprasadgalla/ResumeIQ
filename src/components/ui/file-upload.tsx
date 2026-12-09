"use client";
import { AnimatePresence, motion, useIsPresent } from "motion/react";
import { useQuietMotion } from "./motion";
import { duration, ease } from "@/lib/motion";
import { useRef, useState } from "react";
import { FileText, UploadCloud, X } from "lucide-react";
import { Button, Input } from "./primitives";
function FileSummary({
  file,
  size,
  busy,
}: {
  file: File | null;
  size: string;
  busy: boolean;
}) {
  const present = useIsPresent();
  const reduced = useQuietMotion();
  return (
    <motion.div
      className="file-summary"
      aria-hidden={!present || undefined}
      initial={{ opacity: 0, y: reduced ? 0 : 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: reduced ? 0 : -4 }}
      transition={{ ease, duration: reduced ? 0 : duration.file }}
    >
      <span className="upload-symbol">
        {file ? <FileText /> : <UploadCloud />}
      </span>
      <strong className="filename">
        {busy ? "Checking PDF…" : file ? file.name : "Drop your résumé here"}
      </strong>
      <p>{file ? size : "PDF format · Up to 4 MB"}</p>
    </motion.div>
  );
}
export function FileUpload({
  file,
  size,
  error,
  busy,
  onSelect,
  onRemove,
}: {
  file: File | null;
  size: string;
  error: string;
  busy: boolean;
  onSelect: (files: File[]) => void;
  onRemove: () => void;
}) {
  const picker = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);
  return (
    <>
      <Input
        id="resume-pdf"
        type="file"
        accept=".pdf,application/pdf"
        hidden
        ref={picker}
        aria-label="Résumé PDF"
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          if (files.length) onSelect(files);
          e.target.value = "";
        }}
      />
      <div
        className={
          "dropzone" + (drag ? " dragging" : "") + (error ? " invalid" : "")
        }
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null))
            setDrag(false);
        }}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          onSelect(Array.from(e.dataTransfer.files));
        }}
      >
        <div className="file-summary-stack">
          <AnimatePresence initial={false}>
            <FileSummary
              key={
                file
                  ? file.name + ":" + file.lastModified + ":" + file.size
                  : "empty"
              }
              file={file}
              size={size}
              busy={busy}
            />
          </AnimatePresence>
        </div>
        <div className="actions">
          <Button
            id="choose-pdf"
            type="button"
            aria-invalid={!!error}
            aria-describedby={error ? "pdf-error" : undefined}
            onClick={() => picker.current?.click()}
          >
            {file ? "Replace file" : "Browse files"}
          </Button>
          {file && (
            <Button type="button" onClick={onRemove} aria-label="Remove file">
              <X size={14} />
              Remove
            </Button>
          )}
        </div>
      </div>
      {error && (
        <p id="pdf-error" className="error" role="alert">
          {error}
        </p>
      )}
    </>
  );
}
