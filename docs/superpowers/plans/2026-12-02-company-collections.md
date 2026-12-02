# Company Collections Implementation Plan

**Goal:** Implement the approved financial collection and evidence comparison workspace.
**Architecture:** Pure period grouping helper, financial collection using the existing source dialog, dedicated evidence-results component consuming existing search responses. No API contract changes.
**Tech Stack:** Next.js 15, React 19, TypeScript, node:test, Python Playwright.

## Global constraints
Preserve source identity, raw precision, session/request isolation, theme variables, collapsed sidebar, mobile drawer and the user-managed ECS deployment workflow.

### Task 1: Financial collections
- [x] Add failing tests for latest-first grouping, duplicates, missing periods, filtering and exact strings.
- [x] Implement frontend/src/lib/metric-collections.mjs plus declaration and update financial-metric-sources.tsx.
- [x] Preserve source drawer and add bounded scrollable directory, empty/loading states, metric filter.

### Task 2: Evidence workspace
- [x] Add browser fixture regression that fails against the old company page.
- [x] Add evidence-results.tsx for selection, exact text, ranks, source actions and up-to-two comparison.
- [x] Compact evidence-search.tsx controls while keeping existing validation/cancellation/history logic; use collapsible coverage and technical metadata.
- [x] Update company page ordering and portal.css responsive/theme rules.

### Task 3: Verify and deliver
- [x] Run frontend tests and production build.
- [x] Run browser fixtures for period/filter/source dialog, comparison limits/reset, original text, warnings, API errors, scope isolation, eight widths, dark theme and sidebar interaction.
- [x] Inspect desktop/mobile screenshots, review diff, record validation evidence.
- [x] Commit, generate source-only ECS package, verify checksum/readback and deliver deploy script. No remote deployment.
