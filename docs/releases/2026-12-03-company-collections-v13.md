# Company collections and evidence workspace v13

Implements the user-approved preview: latest-first financial period playlist with selected-period details and metric filter, bounded directory scroll, source drawer and exact decimal display. Financial collections appear before evidence search on company pages. Existing company-period filter still restricts the collection.

Evidence controls are compact; index coverage and query-package import remain available through disclosure controls. Results use a candidate directory and full original-text panel. Up to two selected candidates can be compared side by side with separate company/period/scope, lexical/vector ranks and original source actions. Changing scope, editing the question or rerunning search discards the old result and comparison selection. No confidence score or financial conclusion is inferred from ranking.

Validation: 86 frontend tests passed; Next.js production build with type checking passed. Synthetic API browser regression checked 7-period/14-record collection, exact amount strings, metric and outer period filters, original source dialog/PDF page, candidate text, selection limit, comparison scopes, reset, empty results, HTTP 503, wrong-company rejection, 8 viewport widths (320–2372px), dark theme and collapsed sidebar. No page errors. Browser fixture APIs do not establish production service health. Script: scripts/verify_company_collections.py. The source packager verifies manifest and archive readback.

ECS upload/deployment remains the user's responsibility. Completion requires the installation unit to finish successfully, final PASS deployment marker, matching SOURCE_REVISION, and user confirmation of the two new UI sections.
