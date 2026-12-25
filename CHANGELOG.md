# Changelog

## Unreleased

- Added a tailored resume: a version of the uploaded resume reworded for the job, checked against the original, editable, and downloadable as Word, PDF or TXT.
- Fixed the tailored resume adding qualities from the job, such as "responsive", that the resume does not state.
- Rewrites that turn building or doing something into designing or managing it are now removed.
- Fixed a false "left out" warning when the tailored resume splits a skills list into groups, and a missed warning when it drops one skill.
- Fixed "REST APIs" and "Automated testing" being listed as missing when the resume words them differently.
- Fixed the rewrite and letter checks accepting tools the resume does not name, such as "Java" for "JavaScript" or "AWS" for "award".
- Rewrites that turn help with a task into sole credit are now removed.
- Counted known job requirements the model skips, and treated "A or B" as one requirement, so match scores are no longer too high.
- Fixed skills being marked as missing when the model misquoted a resume that names them.
- Fixed words split at joined letters such as "fi" in some PDFs.
- Kept right-aligned dates with their job when a PDF stores them separately.
- Reported missing model output as an incomplete response instead of an outage.
- Asked for 3 to 5 wording-only rewrites, accepted "RESTful" for "REST", and logged rewrite counts without text.
- Added a confirmation before "New analysis", "Clear workspace" or "Clear results" discards unsaved work.
- Shared one claim word list between the rewrite filter and the cover letter check, and widened it.
- Asked the model to score every preferred item and every gap it reports.
- Removed product branding from cover letter files and added wait times to limit messages.
- Fixed shrinking sidebar icons, missing page titles, the saved report breadcrumb and singular counts.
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
