# ResumeIQ — Product requirements

## Goal
A guest-first AI résumé and job-description matching portfolio application. Target zero additional expenditure using existing development subscriptions and verified free service quotas.

## Scope
P0: dashboard, PDF upload (4 MB), pasted job description (15,000 characters), text extraction, evidence-based matching, skill gaps, truthful bullet rewrites, sample demo, responsive themes, error states. P1: cover letter, opt-in local history, print/export, four palettes. No accounts or permanent server résumé storage.

## Journey
Landing → dashboard → new analysis → extraction and preview → consent → streaming analysis → results → skills/optimizer/cover letter. Users can clear local data.

## Acceptance
Valid text PDF works; scanned, encrypted, malformed and oversized files receive actionable errors. Missing evidence is not treated as proven absence of ability. Suggestions never invent metrics, qualifications or experience. Score is a heuristic, not an ATS prediction. Demo data clearly labeled. Mobile and keyboard navigation work. Quota exhaustion offers sample mode without paid fallback.
