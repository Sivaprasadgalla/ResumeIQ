# Portfolio content

**One line.** ResumeIQ compares a résumé with a role description and shows the evidence behind its compatibility estimate.

**Short description.** A guest-first Next.js application for PDF extraction, evidence-based résumé analysis, skill gaps, editable cover letters and local document exports.

**Portfolio description.** Candidates can preview extracted text, consent to Gemini processing and inspect a report whose final score is computed by TypeScript. A four-palette workspace presents the findings, grounded rewrite suggestions and a letter editor. Optional IndexedDB history retains only summary metrics. Public processing is gated by distributed abuse and budget controls.

**Stack.** Next.js App Router, TypeScript, React, Tailwind, Radix, Lucide, Geist, Motion, Zustand, Recharts, Zod, unpdf, Gemini via Vercel AI SDK, Upstash Redis, pdfmake, Vitest and Playwright.

## Résumé bullets

- Implemented bounded PDF extraction in disposable Node.js workers with validation, cancellation and text-layer diagnostics.
- Grounded model-proposed evidence against résumé text and computed weighted compatibility scores in a deterministic TypeScript engine.
- Built an automatic IndexedDB report history with repeat-input matching, a record cap and browser-local deletion.
- Implemented shared AI quotas and owner-checked expiring leases with Redis Lua and keyed client identifiers.
- Delivered a responsive letter editor with local multipage PDF and plain-text export, plus browser tests that inspect edited downloads.

**GitHub description.** Evidence-based résumé matching and cover letter drafting with Next.js, deterministic scoring and browser-local history.

**LinkedIn description.** Built a guest workspace that turns a text-based résumé PDF and a job description into a reviewable compatibility report. The project explores evidence validation, deterministic scoring, anonymous request budgets and browser-local data lifecycles.

**Repository topics.** nextjs, typescript, gemini, ai-sdk, resume-analysis, indexeddb, redis, playwright, accessible-ui.

**Interview highlights.** Explain why a schema-valid answer can still be wrong, how a worker timeout differs from a Promise timeout, why raw evidence is omitted from history, and how concurrent AI calls reserve one shared budget.
