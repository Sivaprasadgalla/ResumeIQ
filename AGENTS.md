# Codex instructions
Read docs/PRD.md, UI-DESIGN.md, ARCHITECTURE.md, API.md, SECURITY.md and TASKS.md before editing. Implement one requested phase at a time. Preserve approved dashboard and upload direction. Use strict TypeScript, small reusable components, server-only secrets, Tailwind tokens, accessible UI. Prefer simple solutions; no paid dependencies or billing, no unapproved external services, no proprietary template code. Verify package APIs against installed versions. Do not invent test results or résumé evidence. Use synthetic fixtures. Do not deploy, push or change billing without explicit approval. Run relevant tests, lint, typecheck and build; report failures and changes. Update NOTES.md. Ask before material scope or architecture changes. Stop after phase acceptance and summarize files, commands, tests and remaining risks.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
