# Graphite dark appearance (v23)

The reference uses a neutral charcoal background, crisp grey and white borders,
light selected navigation, and compact, squared controls. The updated dark
appearance adopts these visual features while keeping the existing financial
research workflows and warm light appearance.

## Scope

- All new CSS is scoped to `html[data-theme=dark]`.
- Graphite page, sidebar, toolbar, cards and nested report-year containers.
- Pale selected navigation and action buttons with dark, legible labels.
- Blue year labels and green source status. Orange and teal financial series.
- Company and report directories continue to show twelve items per page.
- The v22 composite search focus treatment remains intact.
- APIs, report content, accounts and database are unchanged.

## Acceptance

Use the production build and explicit local API fixtures for visual acceptance.
Check companies, report directory, company financial overview and financial
comparison at 1600, 1100, 760 and 390 CSS pixels. Confirm the absence of document
horizontal overflow and JavaScript page errors. Exercise pagination, search,
theme switching and both chart modes. Compare the light appearance to v22.

Check main text, secondary text, year badges, selected navigation and company
code contrast using computed colors. Company card boundaries must have at least
3:1 contrast to their surface; text must have at least 4.5:1 contrast.

Local fixture checks do not establish authenticated production acceptance.
