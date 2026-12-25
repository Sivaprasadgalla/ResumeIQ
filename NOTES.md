# Engineering notes

## Tailored resume and audit · 25 December 2026

### Feature

`/dashboard/tailored-resume` turns the uploaded resume into a version worded for the job. It adds one endpoint, `POST /api/v1/tailored-resume`, and one free MIT package, `docx` (9.16.0, chosen because it passes pnpm's minimum release age). `fflate`, already used by `docx`, is a development dependency for reading Word files in tests.

- The server numbers the resume lines. The model returns structured sections and cites the lines behind each bullet, so every rewrite can be compared with its source.
- `src/lib/resume/verify.ts` removes skills, summary sentences and facts the source does not contain. A bullet that adds a claim, drops a number or overstates the role returns to the original wording. Facts from one entry that are far apart in the source are listed for the user to compare.
- The user can add true facts the resume leaves out. These count as source lines.
- Email and phone stay masked in the request. The browser puts them back from the original text.
- The review panel lists original lines that were left out, job terms not named, and missing contact details or dates. It does not claim an ATS score.
- Word, PDF and TXT share one list of blocks in `src/features/exports/resume.ts`: one column, conventional headings, no tables.
- The resume lives in tab memory and is lost on refresh, like the letter.
- Letters and tailoring share `src/lib/ai/run-with-fallback.ts`. The analysis handler still has its own loop because it streams.

### Audit findings

- Fixed: name matching used substrings, so "Java" passed for "JavaScript" and "AWS" for "award". This affected rewrites and the letter check.
- Fixed: a tool at the start of a rewrite was not checked. Unmet requirements are now checked anywhere in the line.
- Fixed: "Helped with migrating" could become "Migrated".
- Fixed: some PDFs store right-aligned dates away from their jobs, and a live run swapped the dates of two jobs.
- Fixed: `NoOutputGeneratedError` was reported as an outage.
- Open: a resume and job description near their limits in a non-Latin script can exceed the 64 KiB body limit, although the form accepts them.
- Open: several packages have newer versions. `pnpm audit` reported no known vulnerabilities, so none were upgraded.

Scoring version is 1.3.1 and the analysis prompt is 1.5.0, so earlier inputs are analysed again.

### First run with a real resume

A run with the owner's own resume and a sample job description found problems the invented resume had not. No personal text is stored in the repository.

- Fixed: when the model misquoted its evidence, the skill was marked as missing even if the resume named it. The resume line that names the skill now replaces the bad quote.
- Fixed: the model returned 11 of about 35 requirements, so the score was too high. The prompt now allows 40 and asks for one entry per line. `src/lib/scoring/job-terms.ts` then adds known tools and practices the model skipped and merges alternatives, so "PostgreSQL or MongoDB" is met by either. Practices such as "Agile" are always filed under keywords, because one entry in the small experience category moved the score from 68% to 53% between runs. With that, four live runs on the same resume and job counted 30 to 34 requirements and scored 60, 64, 67 and 68%, against 75% before. The remaining spread comes from how the model splits the duties. The list covers common software names only. Other professions, unlisted tools and general duties still depend on the model.
- The analysis output ceiling is now 8,192 tokens to fit the longer list. A host that sets `ANALYSIS_OUTPUT_TOKENS=4096` should raise it.
- Fixed: a PDF that stores joined letters such as "fi" separately produced split words, including a misspelt employer. Pieces that touch are now joined.
- Fixed: the tailored resume dropped project technology lists, the achievements section and the personal website. The prompt names these, the browser finds a labelled site, and the review panel lists any tool missing from a list and any sentence no new line covers. Before, a dropped line passed when its words appeared anywhere else.
- Fixed: a matched degree was listed as a missing job term.
- Tailoring runs at temperature 0.5, and each bullet names the job requirement it supports. The free Flash Lite models still copy most bullets that already read well. In five calls with nearly the same final prompt, each reworded one work bullet, plus the summary and the order. Two larger free models returned 503 when tried, so they were not compared.

### First run on the hosted app

A run on the live site with an invented resume worked from upload to downloads and found two wording problems.

- Fixed: "Responsible for the checkout page" became "Built responsive user interfaces", with "responsive" taken from the job. Describing words from the job, such as "responsive", "scalable" and "customer-facing", now count as claims. A bullet that adds one the resume does not contain returns to the original wording, and a summary sentence is removed. One example in the prompt added "customer-facing" from the job, so it was corrected (tailoring prompt 1.2).
- Fixed: "REST APIs" and "Automated testing" were listed as missing although the resume said "REST services" and "unit tests". The list now uses the same alternative spellings as the scoring.
- Fixed: two local runs after that change turned "Built" into "Designed" and "Did weekly releases" into "Managed". A rewrite that claims design, management or ownership the line does not state now returns to the original. This also applies to the optimizer.
- Fixed: the review panel said a skills list was left out when the new resume had split it into groups. A list without a label now needs every item to appear, on any line. This also catches one dropped skill, which passed before.
- Fixed: a browser test expected an empty results page after a refresh, although the app restores the saved report. It passed only when it looked before the report loaded.
- Limit: describing words are recognised by their ending or a hyphen, plus "dynamic", "modern" and "secure". Others can still pass. The check covers the whole resume, so a quality stated for one job can be moved to another. The optimizer's rewrites do not check describing words yet.

### Verification

Lint, typecheck, unit tests, the Redis integration, the production build and all Playwright tests passed locally on Node 24. Live Gemini runs with one invented resume returned correct employers and dates after the PDF fix, ignored an instruction hidden in the job description, and named GraphQL only when it was added as a fact. One synthetic resume is a small sample. No real tracking system was tested.

## Missing rewrite suggestions · 24 December 2026

A hosted analysis with prompt 1.3.0 got all 10 expected findings right and ignored a hidden instruction, but returned no rewrites. On 40 handwritten rewrites, the 1.3.0 filter kept the same 26 of 28 faithful ones as before and removed 12 of 12 overstated ones, up from 9. The filter change is therefore an unlikely cause, but the app did not record what the model offered.

- Analysis prompt 1.4.0 asks for 3 to 5 wording-only rewrites when lines could be clearer, with safe examples. The accuracy rules are unchanged.
- "RESTful" is accepted when the resume says "REST".
- The analysis log line includes `rewritesOffered` and `rewritesRemoved`. It never includes text.

Prompt 1.4.0 has not run against live Gemini. If rewrites are still missing, zero offered points to the prompt and a high removed count points to the filter.

## Hosted audit fixes · 24 December 2026

An audit of the hosted app with an invented resume led to these changes.

- "New analysis" in the sidebar, "Clear workspace" and "Clear results" ask before discarding work that exists only in the tab. A modified click on "New analysis" opens another tab and leaves the current one alone.
- Analysis prompt 1.3.0 asks for every preferred item, and for every gap named in the weaknesses to be a scored requirement. The server cannot detect a requirement the model leaves out, so the score can still be too high.
- The rewrite filter and the cover letter check share one word list in `src/lib/scoring/claim-terms.ts`. It now covers mentoring, supervision, "effectively", "data-driven" and "decision-making". The wider list can also drop some acceptable rewrites.
- Cover letter files no longer carry the product name. Report files still do.
- Rate and daily limit messages say how long to wait.
- Sidebar icons keep their size, every workspace page has a title, and labels and plurals were corrected.

Choosing a different PDF still clears the current letter without asking. Prompt 1.3.0 has not run against live Gemini, and the hosted hidden-instruction test is still outstanding.

## Model comparison script · 24 December 2026

`pnpm compare:models` runs three synthetic resume and job pairs through the app's own analysis and letter code for gemini-3.1-flash-lite, gemini-3.5-flash-lite and gemini-3.8-flash. It reports valid output, expected findings, quotes missing from the resume, rewrites the app removes, flagged letter sentences, use of a hidden instruction's marker word, time and tokens. One resume contains an embedded instruction.

It makes no requests without `--live`, which also needs both live AI gates and the model allowlist. It keeps each model within 80% of its minute quota and refuses a plan above 80% of its daily quota. It does not use Redis, so the app's own counters do not include these calls and the daily check does not know about earlier use. A failed call is recorded, not retried.

The script was checked with mock models and intercepted responses only. It has not run against live Gemini, so there are no comparison results yet. The claim checks use the same fixed word lists as the app, so letters still need a human read. On a network that replaces TLS certificates, setting `NODE_OPTIONS=--use-system-ca` makes Node trust the system store.

## Cover letter check · 24 December 2026

Prompt 1.2.0 was deployed. A hosted run with the synthetic resume listed all stated responsibilities, but the letter still overstated experience despite two rounds of prompt changes. The editor now lists sentences whose numbers, names or claim wording are absent from the resume. The user can jump to each sentence, edit it, or keep it.

The check runs in the browser, sends nothing and uses no AI quota. It compares words with a fixed list, so it can miss a claim or flag a true one, and it never blocks copying or export. It needs the resume in tab memory, so it is unavailable after a refresh.

## Follow-up after deployment · 24 December 2026

The fixes below were merged and deployed. A second hosted run with the same synthetic resume confirmed phone masking, separate skills, letter paragraphs and sign-off, and the sitemap. It also showed that the model still skipped stated responsibilities and added one unsupported benefit to the letter. Prompt 1.2.0 and letter prompt 1.2 address both and have not yet run against live Gemini.

One CI run lost a file chosen before the upload page hydrated. Delaying the scripts reproduced it. Upload tests now open the page through `tests/fixtures/upload.ts`, which waits for the file button to respond.

## Production review fixes · 24 December 2026

A review of the hosted app led to these changes. See the release checklist for the hosted smoke test.

- Phone masking handles +91 98765 43210 and other international groupings, and keeps lists of years.
- Per-model Redis windows set their expiry once. A model refusal returns the shared budget entry, and fallback does not charge the caller again.
- Evidence matches whole words. A matched specific skill whose quote does not name it becomes partial. Broad skills such as "Version control" stay with the model's judgement.
- Rewrites that add numbers, capitalised terms or listed outcome claims are dropped. This can also drop some acceptable rewrites.
- Prompt and scoring versions are 1.1.0 and the letter prompt is 1.1. Local fingerprints include these versions, so earlier inputs are analysed again.
- Letters use a structured greeting, paragraphs and sign-off, assembled by the server. The HTTP response is unchanged.
- Every model call sets the lowest available thinking level because thinking uses the output budget. The analysis prompt asks for at most 20 requirements to stay within 4,096 tokens.

Remaining: the new prompts have not been run against live Gemini, the unpaid tier's data terms make real resumes unsuitable, and there is no external error alerting. The health route remains a liveness check only.

## Deployment readiness review - 10 December 2026

Local lint, formatting, strict TypeScript, 30 unit tests, the isolated Redis integration and optimized production build passed. The build warns that metadataBase falls back to localhost because SITE_URL is unset locally. `pnpm check:production` fails until SITE_URL is set to the deployed HTTPS origin. Playwright did not finish cleanly after the automatic history changes; rerun the browser suite before release. No hosted Vercel/Upstash smoke test or hosted CI run is recorded. Review repository history for the previously found credential-like example and rotate it at its issuer if it was real. See docs/RELEASE-CHECKLIST.md; public launch remains gated.

## Production workspace update · 10 December 2026

The dashboard shows the user's active analysis, the latest locally saved analysis after refresh, or an upload prompt. Completed analysis reports save automatically in IndexedDB, up to 10 records, with one-way input fingerprints for matching repeats without a new analysis request. Users can delete individual reports or clear all history. Test fixtures remain confined to QA. Hosted processing still requires Redis credentials, a rate-limit secret and a verified daily processing quota. Set SITE_URL to the deployment origin and verify the upload-to-report flow on that host before launch.

## Quota-aware model routing · 10 December 2026

The active Upstash free database is resumeiq in ap-south-1. The app now uses a shared server-only Redis client, an explicit free-tier model registry, 80% per-model utilization budgets, per-model atomic request/token counters and bounded fallback attempts. Verified API identifiers are gemini-3.1-flash-lite, gemini-3.5-flash-lite, gemini-3.8-flash, gemini-3.6-flash and gemini-3-flash-preview, subject to the environment allowlist. A synthetic production-build smoke request reached the route but local Node HTTPS rejected the Redis certificate chain. PowerShell reached the same Redis endpoint with PONG. Hosted Node verification remains required.

## Remaining implementation checklist · 9 December 2026

- [x] Inventory routes, existing uncommitted implementation, contracts and tests. Clean the credential-like example value. The owner must rotate it if issued.
- [x] Phase 5 workspace tools and optional summary history implemented. First matrix covered 16 public and populated views at 10 sizes, with zero overflow or axe findings in the scanned views. Subsequent release runs cover the editor download journey.
- [x] Phase 6 protection implemented. Local Redis Lua contention, duplicate reservation, expiry and ownership tests passed. Hosted Upstash and Gemini remain gated. Initial production-build browser checks identified a localhost/127.0.0.1 origin mismatch, corrected before final verification.
- [x] Phase 7 local release documentation, 10-size browser matrix, visual QA, portfolio assets and deployment assessment recorded in docs/RELEASE-CHECKLIST.md. Production launch remains gated by hosted verification and key rotation if applicable.

Planning: guest-first, no permanent server résumé storage, deterministic scoring arithmetic, synthetic demo fallback. Record actual implementation decisions and test results here.

## Phase 1 · 9 December 2026

### Implementation

The App Router serves the landing page, workspace overview, résumé form, privacy information and five clearly marked future-tool pages. The sample dashboard is the default overview. Launching the guest workspace opens the empty state. The sidebar collapses on desktop and switches to a modal navigation drawer at 880 px.

The source is organized by route, shared component and feature. Server Components render the dashboard structure, sample selection and score calculations. Client Components handle file selection, form state, responsive navigation, appearance preferences and the Recharts donut. The legend exposes the same skill counts as text.

CSS variables centralize canvas, surfaces, foregrounds, status colours and all four planning palettes. Neutral is the default. next-themes handles light, dark and system appearance. A small pre-paint script restores the palette, and locally packaged Geist uses next/font/local so a production build can run without downloading fonts.

Each sample contains the four category inputs, skill counts and improvement suggestions. The dashboard and table share the same scoring function. For the featured sample, 12 of 16 skills match, three partially match, and one lacks evidence. Half credit for partial matches yields 84.375% for skills. The documented category weights yield an overall 86.75%, displayed as 87%.

The résumé form checks the extension, MIME type when supplied, nonempty size, a 4 MiB ceiling and the five-byte PDF header. A selection counter prevents a stale asynchronous header check from replacing a newer choice. The form rejects blank job descriptions and enforces the 15,000-character limit. Choosing **Analyze résumé** validates the inputs locally and explains when AI processing will become available. Document parsing, consent to external processing and real analysis are later milestones.

### Files and dependencies

- Application routes, metadata, icon, loading state and styling live in `src/app`.
- Shared layout, shadcn-compatible UI primitives and charts live in `src/components`. Domain UI and synthetic fixtures live in `src/features/analysis` and `src/features/resume`. Palette startup and class composition live in `src/lib`.
- `package.json`, the pnpm lockfile and workspace settings, TypeScript, PostCSS, shadcn/ui, ESLint, Prettier and Playwright configuration establish the local toolchain.
- Runtime packages include Next.js 16.4.6, React and React DOM 19.3.1, Geist, next-themes, Lucide React, Recharts, react-is, Radix Dropdown Menu and Tooltip, clsx and tailwind-merge.
- Development packages include TypeScript and type definitions, Tailwind CSS and its PostCSS plugin, ESLint with the Next.js configuration, Prettier, Playwright Test and axe-core for Playwright. Exact versions are in `pnpm-lock.yaml`.
- `tests/workspace.spec.ts` contains the browser regression suite. The README contains setup commands and links to the four retained screenshots in `docs/screenshots`.
- The new local Git repository includes the original planning files in baseline commit `7d2fd47`.

### Verification

| Check                                                   | Result                                                                                                                                                                                                                            |
| ------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ESLint, strict TypeScript, Prettier                     | Passed                                                                                                                                                                                                                            |
| Production build                                        | Passed. Production server responded locally.                                                                                                                                                                                      |
| Playwright on installed Google Chrome                   | 9 of 9 passed                                                                                                                                                                                                                     |
| Dashboard and upload viewport matrix                    | 1920 × 1080, 1440 × 900, 1024 × 768, 768 × 1024, 390 × 844 and 360 × 800 passed                                                                                                                                                   |
| Page-level horizontal overflow and uncaught page errors | None observed on either screen in the viewport matrix                                                                                                                                                                             |
| Automated accessibility scans                           | No axe violations in the configured WCAG A/AA rule sets on the two screens across the six sizes                                                                                                                                   |
| Appearance and palettes                                 | Light and dark contrast scans passed with Neutral, Botanical, Warm and Lavender. Refresh persistence and system colour-scheme changes passed.                                                                                     |
| Navigation                                              | Sample selection, empty guest state, sidebar collapse, future-tool route, mobile drawer, Escape and focus restoration passed                                                                                                      |
| Form                                                    | Native picker, replacement, removal, drop, invalid extension, invalid header, empty and oversized PDFs, exact size and text limits, whitespace rejection, valid submission without a network write and clearing on refresh passed |

Visual review covered both screens on desktop, tablet and mobile, the eight light/dark palette combinations, the empty state, the collapsed sidebar and the mobile drawer. During review the future-tool badges were consolidated to keep sidebar labels on one line. The accessibility pass exposed a focusable element in the decorative donut. The chart and pie now yield keyboard navigation to the accessible text legend and page controls. Neutral selection also now restores explicitly on refresh.

Additional browser checks covered keyboard-only appearance selection, the dark upload form in all four palettes, and clearing the file and job description when returning through browser history. Reviewing the scrolled validation state also led to clipping the unfocused skip link so it stays hidden during full-page capture.

The browser run used Chrome on Windows with emulated viewport sizes. Physical device, other engine and manual screen-reader coverage remain unverified. PDF header validation checks the file type only. Readability, encryption and extractable text require the planned parser. Phase 1 uses no API credentials, database or external processing.

## Phase 1 motion refinement

Motion 12.43 drives the viewport reveals, numeric counters, compatibility fills, donut sweep, shared tab underline and file-summary crossfade. Durations and the common ease-out curve live in `src/lib/motion.ts`. The same values drive CSS transitions on the native dialog, sidebar, Radix portals, colours and buttons. Dashboard sections reveal once on viewport entry. File controls and accessible score text are independent of the animated presentation. Reduced-motion mode renders final values and visuals immediately.

Browser frame sampling caught the compatibility fill staying at zero width. The observer now measures the stationary track while Motion scales its child. A regression test scrolls the track into view and checks both intermediate frames and the final scale. Playwright also covers file selection and removal during transitions, drawer focus restoration, offscreen content under reduced motion, and appearance changes after the staggered cards settle.

Verification passed for ESLint, strict TypeScript, Prettier, the production build and all 14 Playwright tests in Chrome on Windows. The viewport matrix covers widths from 360 to 1920 px. A separate frame recording verified intermediate values on the banner, first and last statistic cards, compatibility bar and donut.

Switching roles in Recent analyses now transitions compatibility bars from the currently displayed percentages and gently reveals the incoming sample heading. The dashboard shell stays mounted during the change. A Playwright regression check measures the rendered experience bar between its 90% and 80% endpoints.

## Phase 2 · Résumé processing and validation

The upload form now posts a single PDF to `/api/v1/resume/parse`. The Node.js handler bounds the multipart body before decoding it, checks the file metadata and signature, and starts a disposable unpdf worker. The worker verifies the PDF terminator, visits every page, preserves line endings supplied by the text layer, and rejects protected documents, unusable text and excessive input. Normalization, contact masking, limits and response types are shared through the PDF and résumé modules. API.md documents the response and SECURITY.md records the process, time and memory boundaries.

The form continues using its component-scoped memory. Phase 1 had no Zustand store or cross-route consumer, and unmounting the form clears the sensitive state. AbortController cancels superseded requests and prevents stale responses from updating the preview. Analyze prepares typed redacted text and a validated job description for a future analysis step. The original preview stays available for verification. The privacy notice appears before the file picker.

Key additions are the App Router parse endpoint, `src/lib/pdf/{extract-worker.mjs,service.ts,text.ts}`, the extraction panel, worker tracing configuration, six synthetic PDF fixtures and parse tests. Updates cover validation, the existing form, the privacy page, setup and API documentation, and screenshot assets. The trace includes the worker source and unpdf dependency for Node.js builds.

Extraction depends on the embedded text layer. Columns and complex layouts may read in a different order from the printed page. Partial image-only pages can yield incomplete results. Contact masking does not guarantee anonymity. The parser has no OCR or AI integration.

### Phase 2 review and hardening · 9 December 2026

- `pdfIssue` in `src/features/resume/validation.ts` now permits empty (`""`), `application/x-pdf`, and `application/octet-stream` MIME types alongside `application/pdf` when the `.pdf` extension and `%PDF-` five-byte header match, because browsers serialize `File` objects with an empty `type` as `application/octet-stream` inside `FormData`. Explicit non-PDF MIME types (`text/plain`, etc.) still return HTTP 415.
- `tests/parse.spec.ts` now also verifies empty-MIME client validation, `application/octet-stream` multipart handling, drag-and-drop end-to-end extraction, mid-flight replacement superseding an earlier request, and `axe-core` WCAG A/AA scans on the expanded preview and error/retry states.
- Verification after the final code edit: `pnpm lint`, `pnpm typecheck`, `pnpm format:check`, `pnpm exec next build --webpack`, and all 22 Playwright tests (`PLAYWRIGHT_CHANNEL=chrome`) passed. Default `pnpm build` (Next.js 16.4.6 Turbopack) panicked on this Windows host while spawning the PostCSS loader process for `geist` (`Failed to write app endpoint /page`), so production verification used `--webpack`. State remains component-scoped in `UploadForm` without Zustand until Phase 3 adds cross-route consumers.

## Phase 3 · Gemini AI integration and deterministic scoring · 9 December 2026

### Implementation

- Installed `ai` (`7.1.1`), `@ai-sdk/google` (`4.0.133`), `zustand` (`5.1.0`), and `vitest` (`5.1.2`). Inspected installed AI SDK v7 types and docs to use `streamText` with `Output.object({ schema })`, `instructions`, and `result.stream` (avoiding deprecated `streamObject`, `system`, and `fullStream`).
- `src/schemas/analysis.ts` defines strict Zod request, raw AI output, evaluated report, and SSE stream event contracts (`PROMPT_VERSION = "1.0.0"`, `SCORING_VERSION = "1.0.0"`, `MAX_ANALYSIS_BODY_BYTES = 64 KiB`).
- `src/lib/scoring/engine.ts` verifies quoted requirement evidence and suggestion `original` snippets against normalized source text (downgrading unverified requirements to `not_evidenced` and dropping ungrounded suggestions), deduplicates requirements within categories and across `skills`/`keywords`, applies category weights (`40/30/20/10`) and priority weights (`required: 2`, `preferred: 1`) with match values (`1 / 0.5 / 0`), redistributes empty category weights proportionally, guards bounds/division-by-zero, and rounds only `matchScore` once.
- `src/lib/ai/{config,errors,prompts,provider,service,handler}.ts` configure server-only `@ai-sdk/google` access, verify `GEMINI_MODEL` against structured-output-capable Gemini Flash models (`gemini-3.1-flash-lite-preview` in `.env.example`), apply `thinkingConfig: { thinkingLevel: "minimal" }` on supported Gemini 3.x models, gate live calls behind `LIVE_AI_ENABLED=true`, escape prompt boundary delimiters (`</resume_text>`, `</job_description>`), bound output tokens (`4096`), timeouts (`90s` total / `60s` first-chunk / `30s` inter-chunk), and transient retries (`1` retry for `provider_unavailable` 503 spikes), and map provider/auth/quota/safety/validation/abort errors to safe codes.
- `src/schemas/analysis.ts` separates `aiModelOutputSchema` (passed to Gemini `Output.object`, omitting `minLength`/`maxLength`/`minItems`/`maxItems` constraints that exceed Gemini's constrained-decoding state budget) from strict post-stream `aiAnalysisSchema` server validation.
- `src/app/api/v1/analysis/route.ts` runs on the Node.js runtime, normalizes and redacts contact identifiers server-side, sets `Cache-Control: no-store`, and streams SSE `progress`, `complete`, and `error` events.
- `src/stores/workspace-store.ts` provides a memory-only Zustand store (no persistence) for upload, extraction, job description, consent, stage, report, and error state. `UploadForm` and `DevAnalysisPreview` (`src/features/analysis/dev-preview.tsx`) add external AI consent, duplicate-submission prevention, `AbortController` cancellation, retry recovery, and a clearly labeled Phase 3 development preview.

### Verification

- `pnpm lint` (`eslint . --max-warnings=0`), `pnpm typecheck`, and `pnpm format:check` passed.
- `pnpm test:unit` (`vitest run`): 13 / 13 passed across `tests/unit/scoring-and-schemas.test.ts` and `tests/unit/analysis-api.test.ts` using `MockLanguageModelV4` (no live Gemini quota consumed).
- `pnpm exec next build --webpack`: Passed (default Turbopack `pnpm build` still panics on this Windows host).
- `PLAYWRIGHT_CHANNEL=chrome pnpm test`: 24 / 24 passed across `tests/analysis.spec.ts`, `tests/parse.spec.ts`, `tests/motion.spec.ts`, and `tests/workspace.spec.ts` using mocked `/api/v1/analysis` SSE responses.
- **Live Gemini smoke test**: Passed against `POST /api/v1/analysis` using `.env.local` (`GEMINI_MODEL=gemini-3.1-flash-lite-preview`) on a realistic multi-section résumé/JD: returned HTTP `200`, streamed all five `progress` stages and `complete` (`matchScore: 83`, verified evidence, `1782` total tokens, `44471 ms`). Live testing revealed that Google AI Studio returned `404` for `gemini-2.5-flash` on new keys, returned `503` demand spikes on `gemini-3.5-flash-lite`, burned >20–45s in default thinking mode without `thinkingLevel: "minimal"`, and rejected overly constrained JSON Schema FSM bounds until `aiModelOutputSchema` was separated. Credentials were moved out of git-tracked `.env.example` into gitignored `.env.local`.

## Phase 4 · Analysis results, skill gap analysis, and résumé optimizer · 9 December 2026

### Implementation

- Replaced the Phase 3 inline development preview (`dev-preview.tsx`) and connected `UploadForm` to redirect automatically to `/dashboard/results` upon successful analysis completion.
- Implemented pure selectors and transformation utilities in `src/features/analysis/selectors.ts` and extended `src/stores/workspace-store.ts` with transient `skillFilters` and `reviewedSuggestions` state (automatically reset when a new analysis completes or cleared; zero `localStorage` or `IndexedDB` persistence).
- Implemented `/dashboard/results` (`src/features/analysis/results-view.tsx`) with `AnalysisSummaryBanner`, animated `ScoreRing` (1200 ms), `AnalysisStatGrid` using `Counter`, `CompatibilityBreakdownCard` handling non-applicable (`N/A`) categories without rendering `0%`, `Distribution` donut chart with Recharts tooltips and empty-skills fallback, AI strengths/gaps/missing-evidence cards, and navigation actions.
- Implemented `/dashboard/skills` (`src/features/analysis/skills-view.tsx`) with summary strip, search, status/priority/category filters, gap prioritization (`required` + `not_evidenced` first), icon+label `RequirementStatusBadge`, and `AnimatePresence` evidence/explanation expansion (`375 ms`).
- Implemented `/dashboard/optimizer` (`src/features/analysis/optimizer-view.tsx`) with side-by-side desktop / stacked mobile comparison cards, section filtering, `Mark as reviewed` progress bar (`400 ms`), and individual + bulk `CopyActionButton` (`275 ms` feedback with clipboard error fallback).
- Integrated `MyWorkspaceView` (`src/features/analysis/my-workspace.tsx`) into `/dashboard?view=guest` so real analyses render there while keeping `Sample dashboard` and mock `Recent analyses` strictly separated. Updated `Shell` navigation and `[tool]/page.tsx` so `Results`, `Skill insights`, and `Résumé optimizer` are active routes while `Cover letters` and `Analysis history` remain marked `Soon`.

### Verification

- `pnpm lint` (`eslint . --max-warnings=0`), `pnpm typecheck`, and `pnpm format:check` passed.
- `pnpm test:unit` (`vitest run`): 18 / 18 passed across `tests/unit/phase4-results.test.ts`, `tests/unit/scoring-and-schemas.test.ts`, and `tests/unit/analysis-api.test.ts`.
- `pnpm exec next build --webpack`: Passed (all 14 pages and both Node.js API routes built cleanly; default Turbopack `pnpm build` still panics on this Windows host).
- `PLAYWRIGHT_CHANNEL=chrome pnpm test`: 25 / 25 passed across `tests/analysis.spec.ts`, `tests/parse.spec.ts`, `tests/motion.spec.ts`, and `tests/workspace.spec.ts`, covering redirect, results/skills/optimizer/workspace flows, clipboard copy, review progress, empty states, light/dark + all palettes, `axe-core` WCAG A/AA scans, and all six viewports (`1920` to `360` px).
- Visually inspected captured desktop and mobile screenshots in `docs/screenshots/{results-light-1440,results-dark-1440,skills-1440,optimizer-1440,results-390,skills-390,optimizer-390,workspace-real-1440,results-empty-1440}.png`. During visual review, adjusted mobile `.compact-heading` stacking and action alignment in `src/app/globals.css`. Video recordings were not captured.

## Landing page typography and layout

Reworked the public home page with sentence-case English copy, the plain spelling resume, a responsive document illustration and direct descriptions of the workspace tools.

## Site-wide English typography

Standardised the spelling of resume across navigation, forms, reports, exports, metadata and recovery messages. Aligned the analysis action with its progress label, removed a doubled separator in the report footer and eased heading spacing.

Added a secret-safe production configuration check. The local environment has a generated request-signing secret. Hosted Redis access, the production origin and a verified daily budget are still required.
