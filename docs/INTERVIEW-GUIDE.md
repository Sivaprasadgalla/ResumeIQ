# ResumeIQ interview guide

### Why use the App Router?

The landing and privacy pages, route metadata and dashboard composition belong to the server. Interactive filters, themes, the editor and IndexedDB need the browser. Route handlers keep Gemini and Redis credentials on the server. A per-request script nonce requires dynamic HTML rendering.

### How do you contain a poorly formed PDF?

Bound the multipart body while reading, then validate the individual file, extension, MIME and signature. A separate worker limits page count and extracted characters. A timer terminates the worker. A heap ceiling bounds JavaScript allocations, while the host must enforce process-wide limits. Image-only documents need a text-based replacement.

### What does structured Gemini output guarantee?

The SDK requests a schema-shaped result. Zod validates complete output again before use. A schema can validate types and lengths. A separate source check verifies quotations, and a human must still review semantic accuracy. No tool is available to execute embedded document instructions.

### How is the score computed?

A required full match contributes two points out of two. A preferred partial match contributes half a point out of one. Weighted category averages combine into the final score. An inapplicable category redistributes its weight. Round the final result once. The extraction feeding these calculations remains probabilistic.

### Why store a workspace in Zustand and summaries in IndexedDB?

Zustand preserves ephemeral state across client navigation. Refresh clears the source and full report. IndexedDB supports transactional writes, deletion and stable report IDs. Users opt in before a write. Opening a historical summary costs no AI quota and reveals no copied résumé passages.

### What prevents concurrent requests exceeding the budget?

A Redis Lua script checks the rolling window, active leases and duplicate lock before writing all reservations atomically. Releases check the owner. Expiry recovers a slot after a crash. Analysis and letters share the AI budget. The parser has a separate budget. A Redis error stops public processing.

### How does caching preserve isolation?

Only cooldown metadata is cached. Keys use a server-side HMAC, operation and version inputs. Cached values have a schema and a TTL. Sensitive HTTP responses use no-store. There is no shared result lookup for résumés, prompts or letters.

### How are export and frontend costs controlled?

The PDF generator and embedded fonts load when exporting. It lays out selectable text with A4 margins and page numbering. The main route does not need the PDF library to render. Motion uses shared timing, transforms and reduced-motion support.

### How do you verify the release?

Run the frozen install, lint, type generation, compiler, mocked tests, Redis concurrency test, production build and Playwright. Inspect screenshots as well as viewport assertions. Parse the exported files. Audit dependencies. Account-level quotas, infrastructure retention and deployed limits require separate verification.

### What would you change with more evidence?

Measure extraction failures by error code without logging documents. Evaluate false-positive requirement matches on consented synthetic evaluation pairs. Collect field timing only with a justified privacy model. See the release checklist for unresolved verification.
