# ResumeIQ case study

A job description lists expectations. A résumé describes selected work. ResumeIQ helps a candidate connect the two by showing the evidence behind a compatibility estimate and pointing out claims that need review.

## From PDF to evidence

A guest selects a text-based PDF. A Node.js worker extracts its text and returns a preview with warnings. The user can check extraction quality before consenting to external processing. The server wraps the résumé and role description in a versioned prompt, requests structured output from Gemini and validates the completed response with Zod. A quoted requirement match must survive normalization and source matching before it can contribute credit. The model has no tools, file access or external actions.

The scoring engine assigns category weights of 40%, 30%, 20% and 10% to technical skills, experience, keywords and qualifications. Required items carry twice the weight of preferred items. Partial evidence earns half credit. Categories with no applicable requirements redistribute their weights across the others. Different model classifications can change the inputs even though identical inputs produce identical scores.

## Designing a guest workspace

Next.js renders the route structure. Client components use an in-memory Zustand store for the source material and active report. Results, skills and optimization views share that report. The overview starts empty and populates when an analysis completes. The cover letter editor submits only on demand, validates the full draft and gives the user control over edits and exports.

The sidebar becomes a keyboard-accessible drawer on narrow screens. Geist typography, shared colour tokens, four palettes and named Motion durations keep report, history and editor views consistent. Charts have text equivalents. Reduced-motion preferences bypass visual transitions.

## Two deliberate trade-offs

**Restoring a report.** Saving full quotations and suggested rewrites would reproduce parts of the résumé on disk. Opt-in IndexedDB history keeps category scores and counts instead. A returning user can open a saved summary offline from Gemini. Letter generation requires source inputs again.

**Controlling anonymous requests.** Shared IP addresses and unstable network identities make per-client limits imperfect. Fixed-window limits reduce bursts while one atomic Redis operation reserves a global budget and processing slot. Failed provider calls consume their reservation. A short lease recovers abandoned slots. The application avoids a shared cache of model output.

## Verification

Synthetic PDFs cover multiple pages, malformed inputs, encryption and missing text layers. Mocked models exercise structured output and error handling without using provider quota. Browser tests go through the upload form, report, editor and local history. Downloads are parsed again to check the final edited content. The release checklist records browser measurements, release gaps and artifact locations.

## Limits and follow-up

PDF reading order can differ from the visible layout. Contact masking cannot remove every identifier, and a grounded quotation can still be misinterpreted. Cover letters require human review. A release needs an eligible unbilled project, a hosted Redis verification and a deployed synthetic smoke test. Field performance data requires actual users.
