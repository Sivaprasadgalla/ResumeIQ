# Local release verification

The app is deployed at https://resume-iq-analyser.vercel.app. Launch for real resumes remains gated by the unpaid Gemini data terms. The repository remains at 0.1.0.

## Hosted smoke test · 24 December 2026

Run against the deployment of commit 6fe0715 or its equivalent, using one synthetic resume. The deployed commit was not confirmed. PDF extraction, one analysis (gemini-3.1-flash-lite), one cover letter, report restoration after reload, HTTPS, HSTS, CSP and foreign-origin rejection worked. Problems found: a +91 phone number was not masked, two rewrites added unsupported claims, the letter had no paragraph breaks, and the sitemap was empty because SITE_URL was unset. Code changes for these are recorded in NOTES.md and have not been deployed or tested against live Gemini. Fallback models, load and account settings were not tested.

The December 9 screenshots, recording and performance results below describe the previous build. On December 10 the production dashboard switched exclusively to actual workspace data. See NOTES.md for verification of the replacement.

## Product and engineering evidence

| Area           | Verification                                                                                                                                                                                                                                                                   |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| PDF upload     | Multipart, byte limits, header checks, password-protected, malformed, scanned and multi-page synthetic fixtures exercise the real parser.                                                                                                                                      |
| AI integration | SDK model doubles exercise schema validation, source matching, provider errors and cancellation. The letter editor and analysis journeys use mocked HTTP responses.                                                                                                            |
| Data lifecycle | Source text and letter stay in tab memory. Completed reports and one-way input fingerprints save in browser IndexedDB. Browser tests inspect local reuse, deletion and reset.                                                                                                  |
| Quotas         | A real, isolated local Redis server passed the atomic Lua contention, duplicate suppression, expiry and owner-release test. Browser tests use a separate transport double.                                                                                                     |
| Security       | Full and production-only pnpm registry audits returned zero advisories. The production build includes nonce-based CSP, nosniff, denied framing, limited permissions and private workspace metadata.                                                                            |
| Visual QA      | See the desktop, mobile and tablet [captures](screenshots/release/). Review included the navigation drawer, dashboard, upload, reports, editor, history, settings and privacy views. The existing Motion frame tests cover intermediate states, completion and reduced motion. |
| CI             | GitHub Actions workflow installs frozen dependencies, checks the code, runs the isolated Redis test, builds and runs browser tests. Hosted workflow execution remains unverified.                                                                                              |

## Local command results · 9 December 2026

Frozen installation, ESLint, strict TypeScript, Prettier and the default Turbopack production build passed. Vitest passed 27 tests and the separate Redis integration passed. Playwright passed the 31-test Chrome suite in 2.7 minutes after synchronizing the upload-replacement test with interception of its first request. The focused replacement test also passed three consecutive runs. A separate edge-layout test exercises long unbroken names, long suggestions, PDF processing and error layouts.

The letter journey compared the TXT bytes with the edited string and normalized only OS clipboard line endings. It reopened a two-page report and a two-page letter, checked the last sign-off and counted all 160 repeated test passages. Visual inspection of all four A4 pages found readable margins, page numbers and complete content. Keep generated exports private outside synthetic QA.

Desktop and mobile smoke interactions passed in Chromium, Firefox and WebKit. The complete route matrix and automated accessibility sweeps used Chrome. Forty-nine route/drawer images and additional loading, error and long-content captures are in the screenshot directory. The short [workspace recording](../docs/demo/workspace.webm) shows sample exploration, local editing and mobile navigation.

| Lighthouse desktop, local production build | Performance | Accessibility | Best practices | SEO |   LCP | CLS |
| ------------------------------------------ | ----------: | ------------: | -------------: | --: | ----: | --: |
| Landing page                               |          99 |           100 |            100 | 100 | 0.8 s |   0 |
| Sample dashboard                           |          99 |           100 |            100 |  63 | 0.9 s |   0 |

Scores are single local runs with provided throttling, headless Chrome and Lighthouse 13.7.0. Workspace routes deliberately specify noindex. The first mobile Lighthouse attempt returned NO_FCP and produced no usable mobile score. These lab results do not measure field INP. No live Gemini requests or hosted Redis writes were made for this release verification.

## Responsive matrix

Each view in the following list was exercised at 1920×1080, 1440×900, 1280×800, 1024×768, 768×1024, 430×932, 390×844, 360×800, 320×568 and 844×390 landscape. The matrix checks document width and captures at 1440, 768 and 390 pixels.

| Views                                               | Data                                                             |
| --------------------------------------------------- | ---------------------------------------------------------------- |
| Landing, privacy, not-found                         | Public                                                           |
| Dashboard, empty workspace, workspace with analysis | Sample and synthetic active analysis                             |
| Upload                                              | Empty form, separate parsing and recovery tests                  |
| Results, skills, optimizer                          | Synthetic completed report                                       |
| Cover letters                                       | Empty editor and edited letter                                   |
| History, saved history, saved summary               | Automatically stored, restored, individually deleted and cleared |
| Settings                                            | Local preferences and privacy controls                           |

Loading and error transitions have separate functional coverage. Full nine-size visual coverage of forced application/global error boundaries, every transient state and manual assistive-technology certification remain unverified. Mobile sizes are emulated.

## Deployment runbook

1. Confirm the approved project and owner. Rotate the credential-like value previously found in the environment example if it was ever issued. Review repository history and secret-scanning alerts before publication.
2. Import this repository into the approved Vercel project, select the ResumeIQ directory as the root, Next.js as framework, Node 22.x, frozen pnpm install and `pnpm build`. Keep the deployment personal and confirm current Hobby eligibility. [Hobby plan](https://vercel.com/docs/plans/hobby) · [Node runtimes](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions)
3. Configure SITE_URL as the actual HTTPS origin. Set LIVE_AI_ENABLED=false and FREE_TIER_VERIFIED=false. Add a free Upstash REST URL and token and a random RATE_LIMIT_SECRET of at least 32 characters in server-only environment settings. Leave local PDF fallback off. The parser's maximum envelope is 4,259,840 bytes, below the documented 4.5 MB default. Confirm an actual boundary-size multipart request on the deployed runtime. [Function limits](https://vercel.com/docs/functions/limitations)
4. In an approved preview, confirm HTTPS, CSP, HSTS in production, private indexing, health, the PDF worker trace, upload cancellation, Redis denial and recovery. Confirm actual Redis keys contain operational metadata only. Review platform logs and retention.
5. Confirm the Google project is unbilled and the selected Flash model has a free allowance for this specific project. Set the daily limit below the observed allowance, accounting for other consumers. Configure the server key. Only after the hosted safeguards pass, enable both AI gates and redeploy. Use synthetic, non-personal inputs for a limited analysis and letter smoke test.
6. Download and open both PDFs, verify the final URL, then record the deployment and smoke results here before tagging a release. To disable AI, turn off LIVE_AI_ENABLED and redeploy. Do not activate billing or an alternate provider.

An approved linked Vercel project, production URL and hosted Node smoke test remain unavailable in this workspace. Manual screen-reader testing, field INP and hosted performance measurements require separate evidence.

## Current local quota-router verification

The connected Upstash database is named resumeiq with primary region ap-south-1. A read-only model-list request using the configured project exposed the five allowlisted identifiers and generateContent support: gemini-3.1-flash-lite, gemini-3.5-flash-lite, gemini-3.8-flash, gemini-3.6-flash and gemini-3-flash-preview. A synthetic production-build request reached the analysis route, but the local Node runtime rejected the Redis certificate chain while PowerShell reached the same endpoint with PONG. Hosted Node verification is still required.

Run `pnpm check:production` with the target server environment before the hosted smoke test. This command reports missing or invalid settings by name and makes no external requests.
