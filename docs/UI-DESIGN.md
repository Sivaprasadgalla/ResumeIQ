# UI design

Approved direction: original dashboard and upload wireframes inspired by Dashboard V64; do not copy proprietary source. Remaining screens are proposed extensions.

## Tokens

Geist, Tailwind, shadcn/ui, Lucide, Recharts, next-themes. Light canvas #f1f2f4, surface #ffffff, dark canvas #131416, surface #202124. Neutral palette #e6e6e6 #dce2e8 #eee5dc #dce8df. Other palettes: botanical #dce9c5 #e8e1fa #f9dfc6 #d4e8f5; warm #d5e8dc #f2dfd8 #e8e3cd #d9dff2; lavender #dcd6f7 #d5e9ed #f5d9e8 #f3e6c4. Use dark readable text on pastel cards in both modes. Semantic statuses independent of palette. Rounded cards, subtle borders, reduced-motion support.

## Screens

- /: concise landing, launch workspace.
- /dashboard: collapsible sidebar, topbar, four KPI cards, compatibility bars, skill donut, recent analyses. Empty state before first analysis.
- /dashboard/analyze: two-column PDF dropzone and JD textarea; extracted text preview, consent, analyze button. Stack on mobile.
- /dashboard/results: job title, score, breakdown, strengths, gaps, evidence and next actions; skeletons and streaming sections.
- /dashboard/skills: matched, partial, not evidenced tabs; priority, requirement, supporting quote and actionable learning suggestion.
- /dashboard/optimizer: original/improved bullet pairs, explanation, copy button; no fabricated claims.
- /dashboard/tailored-resume: optional facts, consent, review checks, editable sections, Word/PDF/TXT downloads.
- /dashboard/cover-letter: tone selector, generate, editable streamed draft, copy.
- /dashboard/history: automatic local reports, open/delete/clear; empty state.
- /dashboard/settings: theme, palette and clear data.
- /privacy: explain provider processing and retention caveats.

Responsive: mobile drawer, single column, desktop sidebar around 240px, no horizontal page overflow. Use accessible labels, focus states, chart text alternatives and 44px touch targets.
