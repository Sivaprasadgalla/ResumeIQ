# Implementation plan
Each day 3–4 hours, estimate only. P1 can move beyond day 7.

1. Foundation: initialize app, lint/typecheck, theme tokens, sidebar, topbar, dashboard and upload mockups. Acceptance: responsive and accessible, all themes work.
2. PDF: upload validation, parser, preview/redaction, JD input, consent. Acceptance: valid and invalid fixtures pass.
3. AI: verify free quota, adapter, schemas, evidence validation, scoring, streaming. Acceptance: three synthetic pairs and mocked error cases.
4. Results: cards, charts, skills, optimizer, empty/loading/error states. Acceptance: real report renders and copy works.
5. P1: cover letter, opt-in history, print export, demo fixture. Cut P1 if behind.
6. Security and tests: limits, injection cases, privacy, Vitest and Playwright, accessibility. Acceptance: tests and lint/typecheck/build pass.
7. Deploy: verify free hosting, env, CI, smoke test mobile, README, architecture and demo video. Record actual metrics only.

At each phase commit changes, update NOTES.md with decisions and problems, and stop for review. Do not claim tests passed unless run.
