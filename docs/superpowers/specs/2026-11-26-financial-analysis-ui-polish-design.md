# Financial Analysis UI Polish Design

## Goal

Make the financial analysis page readable at a glance while keeping every numeric result and source link auditable.

## Design

- Format chart values with locale-aware thousands separators, fixed decimal precision, and explicit units. Keep labels in a dedicated column so values never overlap the bar ends.
- Replace inline formula code strings with a formula card: a readable LaTeX-style expression, a separate substituted-values line, and a prominent result. The substitution is collapsed by default.
- Remove inline evidence excerpts and SHA-256 blocks from the main flow. Each evidence item has a compact source row and an `打开年报 PDF` action.
- Open evidence details in a right-side drawer with a backdrop and Escape support. The drawer contains metric, period, value, physical page, source hash, excerpt, and the original PDF link.
- Preserve the existing API response, deterministic calculations, financial conclusion, and accessibility semantics.

## Acceptance criteria

1. No chart value is rendered as an unformatted long decimal.
2. Formula text is visually separated into expression, substituted inputs, and result.
3. The main page does not show the full evidence ledger by default.
4. Opening and closing the evidence drawer works by button, backdrop, and Escape.
5. The PDF action opens the verified source URL in a new tab.
6. Existing frontend tests and production build remain green.
