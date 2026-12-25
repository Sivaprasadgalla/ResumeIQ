# HTTP API

The Node.js App Router handlers accept requests from the configured workspace origin. Sensitive responses use `Cache-Control: no-store`. Browser requests with a foreign Origin or cross-site Fetch Metadata receive 403. Setting `SITE_URL` pins the public origin. Request size checks count actual bytes, even without a Content-Length header.

| Method and path | Request | Success |
| --- | --- | --- |
| POST /api/v1/resume/parse | Multipart, exactly one file field named `file` | JSON with text, redactedText, pageCount, characterCount and warnings |
| POST /api/v1/analysis | JSON with resumeText, jobDescription, consent equal to true | Server-sent events with progress followed by complete or error |
| POST /api/v1/cover-letter | JSON with analysis source fields, recipient and style fields below | JSON with a validated plain-text letter |
| POST /api/v1/tailored-resume | JSON with analysis source fields, title, gaps and notes | JSON with a structured resume and review notes |
| GET /api/v1/health | None | `{"status":"ok"}` |

## PDF extraction

The file must have a PDF extension, compatible MIME type and PDF signature. The individual limit is 4 MiB. The multipart envelope permits another 64 KiB. The worker rejects encrypted, malformed, image-only, over-100-page and over-30,000-character documents. A 15-second body deadline and 12-second worker deadline bound processing. Cancellation terminates an active worker. One example successful response is `{"text":"Built dashboards","redactedText":"Built dashboards","pageCount":1,"characterCount":16,"warnings":[]}`.

## Analysis

The analysis handler can route across the explicit free-tier allowlist. It prefers the configured primary model and makes bounded fallback attempts after model quota or temporary provider failures. The response contract and deterministic scoring remain unchanged. Provider identifiers and Redis details stay server-side.

```json
{"resumeText":"Built dashboards with TypeScript.","jobDescription":"Engineer with TypeScript experience.","consent":true}
```

Résumé length is capped at 30,000 characters and job description at 15,000. JSON bodies default to 64 KiB. Both AI APIs reject extra request fields. The server masks contacts before calling Gemini. A successful progress event carries `{"type":"progress","stage":"requesting"}`. A complete event carries `{"type":"complete","report":...}`, where the report contains jobTitle, summary, matchScore, rawScore, breakdown, requirements, skillGroups, strengths, weaknesses, suggestions, disclaimer and metadata. The full machine-readable contract is in [analysis.ts](../src/schemas/analysis.ts). Disconnects propagate an abort signal. A provider failure after streaming begins is an error event inside the original 200 response.

## Cover letter

```json
{
  "resumeText":"Built dashboards with TypeScript.",
  "jobDescription":"Engineer with TypeScript experience.",
  "consent":true,
  "title":"Engineer",
  "company":"Example Studio",
  "manager":"",
  "tone":"Professional",
  "length":"Concise",
  "instructions":"",
  "evidence":["Built dashboards with TypeScript."]
}
```

Title and company allow 160 characters, manager 120 and preferences 1,000. Supply up to 12 excerpts of 500 characters each. The server discards excerpts absent from the normalized source. Tone accepts Professional, Confident, Conversational or Formal. Length accepts Concise, Standard or Detailed. A success has the shape `{"letter":"Dear hiring team,\n\nI built dashboards with TypeScript."}`. The endpoint returns a complete validated object, caps output at 9,000 characters and observes request cancellation. The browser preserves the previous draft on failure or cancellation.

## Tailored resume

```json
{
  "resumeText":"Built dashboards with TypeScript.",
  "jobDescription":"Engineer with TypeScript and GraphQL experience.",
  "consent":true,
  "title":"Engineer",
  "gaps":["GraphQL"],
  "notes":""
}
```

Title allows 160 characters, gaps up to 60 names of 160 characters, and notes 1,500. Notes are facts the applicant adds and count as resume text. A success contains `resume` (name, headline, contact, summary, skills and sections) and `review` (changes, restored, removed and toCheck). The contract is in [tailored-resume.ts](../src/schemas/tailored-resume.ts). `contact` holds only a location, because the browser adds the masked email and phone. Output that exceeds the token limit returns 422 with code `too_large`.

## Errors and limits

Parser failures contain `{"error":{"code":"invalid_file","message":"Choose a PDF file ending in .pdf."}}`. AI errors also contain a boolean `retryable`. Status codes include 400 for malformed data, 403 for origin rejection, 408 for timed-out body reads, 413 for oversized payloads, 415 for content type, 422 for unusable sources, 429 for budget or rate exhaustion, 502 for invalid generated output, and 503 for disabled or unavailable processing. An aborted request can map to 499. Guard-generated throttling includes a Retry-After interval in seconds. Provider-generated error events do not change HTTP headers after streaming starts.

The health route is a process liveness probe. A successful health response does not verify Redis, Gemini or billing. See [Security and budgets](SECURITY.md) for defaults and failure policy.
