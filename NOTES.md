# Engineering notes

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

| Check | Result |
| --- | --- |
| ESLint, strict TypeScript, Prettier | Passed |
| Production build | Passed. Production server responded locally. |
| Playwright on installed Google Chrome | 9 of 9 passed |
| Dashboard and upload viewport matrix | 1920 × 1080, 1440 × 900, 1024 × 768, 768 × 1024, 390 × 844 and 360 × 800 passed |
| Page-level horizontal overflow and uncaught page errors | None observed on either screen in the viewport matrix |
| Automated accessibility scans | No axe violations in the configured WCAG A/AA rule sets on the two screens across the six sizes |
| Appearance and palettes | Light and dark contrast scans passed with Neutral, Botanical, Warm and Lavender. Refresh persistence and system colour-scheme changes passed. |
| Navigation | Sample selection, empty guest state, sidebar collapse, future-tool route, mobile drawer, Escape and focus restoration passed |
| Form | Native picker, replacement, removal, drop, invalid extension, invalid header, empty and oversized PDFs, exact size and text limits, whitespace rejection, valid submission without a network write and clearing on refresh passed |

Visual review covered both screens on desktop, tablet and mobile, the eight light/dark palette combinations, the empty state, the collapsed sidebar and the mobile drawer. During review the future-tool badges were consolidated to keep sidebar labels on one line. The accessibility pass exposed a focusable element in the decorative donut. The chart and pie now yield keyboard navigation to the accessible text legend and page controls. Neutral selection also now restores explicitly on refresh.

Additional browser checks covered keyboard-only appearance selection, the dark upload form in all four palettes, and clearing the file and job description when returning through browser history. Reviewing the scrolled validation state also led to clipping the unfocused skip link so it stays hidden during full-page capture.

The browser run used Chrome on Windows with emulated viewport sizes. Physical device, other engine and manual screen-reader coverage remain unverified. PDF header validation checks the file type only. Readability, encryption and extractable text require the planned parser. Phase 1 uses no API credentials, database or external processing.

## Phase 1 motion refinement

Motion 12.43 drives the viewport reveals, numeric counters, compatibility fills, donut sweep, shared tab underline and file-summary crossfade. Durations and the common ease-out curve live in `src/lib/motion.ts`. The same values drive CSS transitions on the native dialog, sidebar, Radix portals, colours and buttons. Dashboard sections reveal once on viewport entry. File controls and accessible score text are independent of the animated presentation. Reduced-motion mode renders final values and visuals immediately.

Browser frame sampling caught the compatibility fill staying at zero width. The observer now measures the stationary track while Motion scales its child. A regression test scrolls the track into view and checks both intermediate frames and the final scale. Playwright also covers file selection and removal during transitions, drawer focus restoration, offscreen content under reduced motion, and appearance changes after the staggered cards settle.

Verification passed for ESLint, strict TypeScript, Prettier, the production build and all 14 Playwright tests in Chrome on Windows. The viewport matrix covers widths from 360 to 1920 px. A separate frame recording verified intermediate values on the banner, first and last statistic cards, compatibility bar and donut.

Switching roles in Recent analyses now transitions compatibility bars from the currently displayed percentages and gently reveals the incoming sample heading. The dashboard shell stays mounted during the change. A Playwright regression check measures the rendered experience bar between its 90% and 80% endpoints.
