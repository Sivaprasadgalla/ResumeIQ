# Changelog

## Unreleased

- Added `pnpm compare:models` to compare Gemini models on synthetic resumes.
- Removed the sample dashboard, preset roles and sample PDF export. Old sample URLs now open the user's actual workspace.

- Added cover letter generation, editing, copy and local TXT/PDF download.
- Added A4 report export and explicitly labeled sample report downloads.
- Added automatic browser-local analysis history with deletion controls.
- Added distributed request controls, rolling budgets, expiring locks, cooldown caching and content-free operation logs.
- Added security headers, private workspace indexing controls, public metadata and error recovery pages.
- Added regression journeys, viewport checks, isolated Redis integration testing, CI and portfolio documentation.

- Fixed phone masking for +91 and other international formats.
- Fixed per-model quota windows that never expired under daily traffic, and stopped refused models from using shared and per-user limits.
- Removed rewrites that add unsupported numbers, names or outcomes, and tightened evidence matching.
- Added a local cover letter check that lists sentences with wording the resume does not contain.
- Cover letters now have paragraphs and follow stricter accuracy instructions.
- Long model fields no longer discard a whole report. Unroutable Gemini 2.5 identifiers are rejected by configuration checks.
- Sitemap falls back to the Vercel production host. Fixed a race in the cancellation browser test.
