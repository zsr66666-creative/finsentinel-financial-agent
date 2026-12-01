# FinSentinel Pixel-style application redesign

## Goal
Replace the current research portal presentation with the supplied Pixel API-style application UI while retaining FinSentinel financial research, audit, report, evidence, account, and security behavior.

## Visual system
Use a light product dashboard register: lilac paper page, translucent white chrome, violet primary accent, amber secondary accent, mint/cyan data status accents, dark plum ink, 20-24px card radii, hairline tinted borders, ambient tinted shadows, tabular financial numerals, and responsive sidebar-to-drawer behavior.

## Shell
PortalShell owns the fixed desktop sidebar, topbar, global company search, notification/theme/profile actions, mobile drawer, breadcrumb, and main rounded workspace. Sidebar groups are Research, Analysis, Data quality, and Personal. The current route has an obvious lavender selected state. All actions remain real links or existing controls.

## Routes
- `/`: overview dashboard with KPI tiles, coverage trend, audit activity, source coverage, and recent work.
- `/companies`: filterable three-column company cards with coverage and audit entry points.
- `/companies/[companyId]`: company header, KPI row, analysis controls, trend/variance panels, evidence and review panels.
- `/reports`, `/evidence`, `/compare`: shared product toolbar, filter chips, cards, and result states while preserving existing data contracts and request handling.

## Constraints
No backend contract changes, no invented financial values, no replacement of evidence boundaries, no new runtime dependency, and no deployment performed by the agent. Loading, empty, error, success, pending-review, and reduced-motion states remain explicit.

## Acceptance
Existing frontend tests, TypeScript, and production build pass. The package records a new source revision and can be deployed by the user with the existing offline installer.
