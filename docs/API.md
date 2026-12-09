# API contracts
POST /api/v1/resume/parse: multipart file, PDF only, max 4 MB; returns {text, warnings}. No raw file persistence. Validate signature and parser output.

POST /api/v1/analysis: JSON {resumeText, jobDescription, consent:true}; validate lengths (resume 30,000 chars, JD 15,000 chars), reject blank input. Stream using supported AI SDK protocol or explicit SSE adapter: progress, validated section, complete, error. Final report contains jobTitle, summary, matchScore, breakdown, requirements, strengths, weaknesses, suggestions. Requirement: {id, category, name, priority:required|preferred, status:matched|partial|not_evidenced, evidence:string|null, reason}. Suggestion: {section, original, improved, reason}. Evidence must occur in source; validate final report before persistence. Server computes score. No raw provider errors to client.

POST /api/v1/cover-letter: {resumeText, jobDescription, tone, consent:true}; stream draft text, no invented claims. GET /api/v1/health: {status:"ok"}; no secrets.

Errors before stream: 400 invalid, 413 too large, 415 unsupported, 422 unreadable, 429 quota, 503 provider unavailable. During stream send typed error and terminate. Abort on disconnect where supported. Client handles incomplete streams and retry explicitly.
