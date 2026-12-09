# Architecture
Single Next.js App Router application, TypeScript strict, pnpm. Node runtime for PDF and AI routes. Server-only Gemini adapter via Vercel AI SDK; choose model from verified free-tier availability via env. Zod validates inputs and final outputs. Zustand for transient workspace state; IndexedDB only for opt-in sanitized reports. Upstash Redis for atomic rate limits and optional short-lived sanitized cache. No separate Express service.

Flow: upload → parse → redact common identifiers and preview → consent → analyze → extract job requirements and evidence via model → validate → deterministic score → stream progress and final report. Treat document text as untrusted data. Validate evidence against normalized source text; unsupported claims become not evidenced. Do not show partial output as final.

Scoring proposal: skills 40%, experience 30%, keywords 20%, qualifications 10%. Per category, weighted requirements scored matched=1, partial=.5, not evidenced=0; required weight 2, preferred 1. Exclude genuinely inapplicable categories and renormalize. Reject empty requirement sets. Deduplicate requirements within categories; avoid counting same requirement across categories where possible. Round final score once. Model classification remains probabilistic; deterministic arithmetic does not guarantee repeatable AI extraction.

Structure: src/app, components/{ui,layout,charts}, features/{analysis,resume,skills,optimizer,cover-letter,history}, lib/{ai,pdf,redis,security,scoring}, schemas, stores, tests. Server modules never imported into client bundles.
