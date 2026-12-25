# Architecture

ResumeIQ is a guest-first Next.js App Router application. Public pages and dashboard composition are server rendered. Client components own editing, consent, browser downloads, navigation and chart interaction. The root reads a per-request CSP nonce. Geist fonts ship locally.

```mermaid
flowchart LR
    Browser -->|bounded multipart| Parser[Node PDF handler]
    Parser --> Worker[Disposable unpdf worker]
    Worker -->|preview| Browser
    Browser -->|explicit consent| AI[Analysis or letter handler]
    Parser --> Guard[Upstash admission controls]
    AI --> Guard
    AI -->|masked text| Gemini
    Gemini --> Validate[Structured output validation]
    Validate --> Score[Ground evidence and calculate score]
    Score -->|SSE| Browser
    Validate -->|letter JSON| Browser
    Browser -->|automatic local save| IDB[IndexedDB reports and fingerprints]
    Browser -->|local download| Export[PDF or TXT]
```

## State and data boundaries

The Zustand store lives in tab memory and contains the current PDF, extracted text, role description, report, filters and letter draft. Client navigation shares this state. Refresh or workspace reset clears it. Completed analyses are automatically saved to browser IndexedDB (up to 10); a one-way fingerprint supports matching repeated inputs without saving source text. Users can delete one report or clear all history. The report and editor render generated content as text.

The `resumeiq-history` version 1 database stores up to 10 records. A single read/write transaction upserts by report ID and evicts the oldest records. Saved reports include the full analysis and a one-way fingerprint of the extracted resume text and job description for local reuse. Source documents and full job descriptions are not saved. Opening a historical record can load the saved report into the results view. Users can delete individual records or clear the history.

## Processing and export

The parser streams and caps the multipart envelope before unpacking it. A transferable ArrayBuffer moves to the worker. Worker termination on timeout or disconnect bounds CPU work. No application file writes occur during parsing.

The AI SDK requests structured output through a server-only quota-aware model router. The server model registry is the single source for verified free-tier model identifiers, priorities, structured-output support, operations and quota budgets. The router prefers the configured primary model, then makes bounded fallback attempts from the explicit allowlist. The server validates complete output, checks quoted evidence, deduplicates requirements and computes scores. Source-backed rewrite originals are retained only when verified. Overlong prose fields are shortened and unusable entries dropped before strict validation, so one long field does not discard a report. A quote must match whole words, and a quote that does not name a specific skill counts as partial evidence. Rewrites that introduce unsupported numbers, names or outcome claims are removed. The local input fingerprint includes the prompt and scoring versions, so a rule change triggers a new analysis. The server assembles letter paragraphs and signs only with a name found in the resume. Letter prompts are versioned separately, take grounded excerpts and send all fields as untrusted data. An editable output can still contain inaccurate claims, so the editor compares each letter sentence with the resume locally and lists wording the resume does not contain.

Before scoring, the server compares the model's requirements with known tools and practices named in the job description, adds any it skipped and merges alternatives such as "Redux or Zustand".

A tailored resume uses numbered source lines. The model cites the lines behind each bullet and the job requirement it supports, and the server removes unsupported facts or restores the original wording. The browser adds the masked contact details back and builds Word, PDF and TXT files from one ordered list of blocks.

The PDF exporter loads pdfmake and its embedded fonts on demand. It creates selectable A4 text, margins and numbered pages entirely in the browser. TXT exports use the current editor value. Remote rendering and cloud storage are unnecessary.

## Operations and failure boundaries

Per-operation Upstash limits feed an atomic Redis rolling budget and lease reservation. Analysis and letters share the AI budget. Additional atomic counters track each model's daily requests, minute requests and estimated tokens. Each successful reservation stays charged for its quota window even if its provider call fails. Each lease recovers automatically after a crash. The app caches only throttling metadata. Request bodies, full reports, letters and evidence stay outside shared storage. Failures return typed client-safe errors. Infrastructure-specific assumptions, model limits and fallback behavior are documented in [Security](SECURITY.md).

## Directory guide

| Location                   | Responsibility                                                                          |
| -------------------------- | --------------------------------------------------------------------------------------- |
| src/app and src/proxy.ts   | Pages, route handlers, request nonce and metadata                                       |
| src/components             | Shared controls, appearance, motion, navigation and charts                              |
| src/features               | Upload form, dashboards, editor, summaries and exports                                  |
| src/lib                    | AI orchestration, PDF worker, protections and scoring                                   |
| src/schemas and src/stores | Validated contracts and transient workspace state                                       |
| tests                      | Provider doubles, local Redis integration, browser journeys, fixtures and responsive QA |
