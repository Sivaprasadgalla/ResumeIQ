# ResumeIQ

ResumeIQ is a guest workspace for comparing a résumé with a job description. Phase 1 provides an interactive sample dashboard, an empty personal workspace, appearance preferences, and a private input-validation form.

## Local development

Use Node.js 22.13 or later and pnpm 11.5.2. This phase runs without environment variables or service credentials.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open [the landing page](http://localhost:3000), [the sample overview](http://localhost:3000/dashboard), or [the résumé form](http://localhost:3000/dashboard/analyze). **Launch workspace** opens the empty guest view. **Explore sample** opens the synthetic dashboard.

## Verification

```sh
pnpm lint
pnpm typecheck
pnpm format:check
pnpm build
pnpm exec playwright install chromium
pnpm test
```

The browser suite starts the production build on loopback port 3248. To use installed Google Chrome from PowerShell, set `$env:PLAYWRIGHT_CHANNEL = "chrome"` before running `pnpm test`. Use `pnpm start` to serve a completed production build on the default port.

## Implementation

- `src/app` contains the App Router pages, dashboard shell entry point, loading state and design tokens.
- `src/components` contains shared UI, navigation, appearance controls, the file picker and the Recharts donut.
- `src/features/analysis` contains synthetic sample records and the dashboard. The match score is a weighted heuristic. Each sample row opens its corresponding overview.
- `src/features/resume` contains client-side file and job-description validation. Choose or drop one PDF up to 4 MB and enter up to 15,000 characters. The form keeps both inputs in memory.
- `src/lib` contains palette handling and class composition. `components.json` configures shadcn/ui aliases and Tailwind CSS variables.
- `tests/workspace.spec.ts` exercises the two screens, all six target sizes, preference persistence, navigation, form behavior and automated accessibility checks.
- `docs/` contains the original product, architecture, security and design plans. `NOTES.md` records implementation and QA results.

## Screenshots

| Screen | Desktop | Mobile |
| --- | --- | --- |
| Sample dashboard | [1440 px](docs/screenshots/dashboard-1440.png) | [390 px](docs/screenshots/dashboard-390.png) |
| Résumé upload | [1440 px](docs/screenshots/upload-1440.png) | [390 px](docs/screenshots/upload-390.png) |

Boundary testing and the visual review use synthetic inputs. AI processing, PDF extraction and saved reports belong to later phases.
