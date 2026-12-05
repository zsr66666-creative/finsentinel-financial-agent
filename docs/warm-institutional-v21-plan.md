# Warm institutional frontend v21 implementation plan

Goal: deliver the approved warm enterprise research workspace and typographic emphasis using the existing live API contracts, then deploy through the frontend-only staged installer.

Architecture: keep Next.js routes, session/CSRF, company binding, analysis native GET form, report reader locators, verified monetary strings and 12-item pagination. Add a final theme stylesheet, adapt the shell and live company/report views to the approved layout, and reuse the current transactional frontend build switch.

Execution: sequential in the existing linked worktree on codex/enterprise-seven-color-ui. User approved the design and deployment. SSH to 120.24.108.60:22 timed out on this turn, so prepare the concrete ECS upload package and executable launcher as the fallback.

## Constraints

- Never package mock company catalog, example PDFs or financial snapshot values as production data.
- Monetary source strings remain authoritative; missing, wrong-unit or unverified values remain unavailable.
- Preserve quarantine, selected report coverage, source locators, login and native financial-analysis submission.
- Warm cream surfaces, muted grey-green chrome, champagne borders, vivid orange/jade metrics; bold names, current amounts, headings and active navigation.
- Preserve explicit dark appearance and mobile navigation; maintain no whole-document horizontal overflow.
- Only frontend deployment; do not reacquire annual reports, alter backend/database, delete releases or change Nginx.

## Tasks

1. Baseline: npm test --prefix frontend. Inspect current shell, source-bound financial overview, reports, comparison and deployment installer.
2. Add frontend/src/app/institutional.css and import it last in layout.tsx. Adapt portal-shell.tsx for primary navigation and workspace strip while preserving search, sessions, collapse and mobile dialog.
3. Adapt focused-financial-overview.tsx for live KPI ribbon, original-source panel and annual amount table. Source buttons must bind current company/period/metric and show exact original strings.
4. Add a live report directory component using catalogReports output and reader locators. Keep company/industry/year filtering before 12-item pagination; retain seven annual accents and expose selected report details in a right panel or mobile dialog.
5. Add amount/index graph modes and the paged paired-node comparison using source-verified live points. Relative mode requires a positive verified base, and never substitutes zero for missing data. Add focused helper boundary tests for the new relative mode.
6. Validate npm test, Next production build, browser flows with explicit fixture-only interception, current/missing/quarantined company identity, report filtering/paging/reader targets, new source dialog, search and collapse, mobile and explicit dark mode.
7. Copy the existing frontend-only transactional installer with a new release prefix and preflight disk guard. Package only committed frontend, installer and acceptance notes with SHA-256 manifest. Verify archive paths, hashes, source revision and Bash syntax; generate launcher with the actual archive hash.
8. If SSH remains unavailable, deliver archive plus launcher links and the single ECS command. Report local validation separately from remote deployment; never claim online success without ECS service/revision and public evidence.
