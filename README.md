# ResumeIQ

ResumeIQ compares a résumé with a job description and lets you inspect the evidence behind a compatibility estimate. Start with your résumé and target role. External processing requires explicit consent.

![Workspace overview](docs/screenshots/release/empty-1440.png)

## Workspace

- Upload a text-based PDF, check the extracted text and review the contact-masked preview.
- Inspect the weighted score, supporting quotations, skill gaps and suggested rewrites.
- Create a tailored resume for the job, checked against your original. Edit it, then download it as Word, PDF or TXT.
- Generate and edit a cover letter. Copy the edited text or download local TXT and A4 PDF files.
- Export the full analysis.
- Analyses save automatically in browser-local history (up to 10 reports); users can delete reports individually or clear the history.
- Choose light, dark or system appearance with Neutral, Botanical, Warm or Lavender colours.

The server computes a weighted average across technical skills (40%), experience (30%), keywords (20%) and qualifications (10%). Required requirements have twice the weight of preferred requirements. Partial matches receive half credit. Inapplicable categories redistribute their weights. The result estimates fit with the supplied text.

## Run locally

Use Node.js 22.13 or later in the 22.x series and pnpm 11.5.2. From the repository root:

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open [the landing page](http://localhost:3000). The workspace, settings and local editing work without service credentials. Copy the keys from [.env.example](.env.example) to an ignored local environment file. To try only PDF extraction in development, enable LOCAL_PDF_ENABLED. Production processing requires the distributed guard, verified unpaid model quotas, an explicit budget and consent. Run pnpm check:production before a hosted launch.

## Engineering

Next.js App Router combines server-rendered pages with client features built using strict TypeScript, Zustand, Tailwind, Radix, Motion and Recharts. A disposable unpdf worker extracts text. The server returns structured reports validated by Zod. Upstash Redis coordinates quotas and leases. IndexedDB stores completed reports and one-way input fingerprints locally; source documents and full job descriptions are not stored. pdfmake loads on demand to generate selectable local files.

```sh
pnpm lint
pnpm typecheck
pnpm format:check
pnpm test:unit
pnpm test:redis
pnpm build
pnpm exec playwright install chromium firefox webkit
pnpm test
```

To compare Gemini models on synthetic resumes, run `pnpm compare:models` for the request plan, then `pnpm compare:models --live` to make the calls with the key and free-tier settings in your ignored environment file. A default run uses 6 requests per model and takes at least a minute. Results are saved in the ignored `model-comparison` folder.

The Redis integration command requires redis-server and redis-cli on PATH on Linux, or the Windows Redis installation in Program Files. Browser tests use a separate loopback fixture and require no external credentials. All AI fixtures are synthetic.

## Documentation

| Engineering                                                             | Portfolio                                                              |
| ----------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| [Architecture and directory map](docs/ARCHITECTURE.md)                  | [Case study](docs/PORTFOLIO-CASE-STUDY.md)                             |
| [HTTP API](docs/API.md)                                                 | [Interview guide](docs/INTERVIEW-GUIDE.md)                             |
| [Security, privacy and budgets](docs/SECURITY.md)                       | [Portfolio descriptions and résumé bullets](docs/PORTFOLIO-CONTENT.md) |
| [Release checks and deployment instructions](docs/RELEASE-CHECKLIST.md) | [Actual browser screenshots](docs/screenshots/release/)                |
| [Engineering notes](NOTES.md)                                           | [Change log](CHANGELOG.md)                                             |

A résumé can contain identifying details after contact masking. Google restricts the information suitable for unpaid services. Use synthetic or non-personal material. Extraction depends on the PDF text layer, model classifications require review, and the score is a heuristic. See the release checklist for current verification and hosting status.
