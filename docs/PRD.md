# ResumeIQ — Product requirements

## Goal

A guest-first AI résumé and job-description matching portfolio application. Target zero additional expenditure using existing development subscriptions and verified free service quotas.

## Scope

P0: dashboard, PDF upload (4 MB), pasted job description (15,000 characters), text extraction, evidence-based matching, skill gaps, truthful bullet rewrites, responsive themes, error states, automatic browser-local analysis history with delete controls. P1: cover letter, tailored resume with Word/PDF/TXT download, print/export, four palettes. No accounts or permanent server résumé storage.

## Journey

Landing → dashboard → new analysis → extraction and preview → consent → streaming analysis → results → skills/optimizer/cover letter. Users can clear local data.

## Acceptance

Valid text PDF works; scanned, encrypted, malformed and oversized files receive actionable errors. Missing evidence is not treated as proven absence of ability. Suggestions never invent metrics, qualifications or experience. Score is a heuristic, not an ATS prediction. The dashboard shows only the user's analysis. Mobile and keyboard navigation work. Quota exhaustion displays recovery information.
