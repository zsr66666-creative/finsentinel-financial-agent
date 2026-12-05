# Warm institutional frontend v21

Date: 2026-12-05. This release implements the approved cream/grey-green/champagne UI and selective bold typography in the production Next.js frontend.

## Delivered behavior

- Warm institutional shell, three primary modules, contextual company navigation, persistent desktop collapse and modal mobile navigation.
- Company-specific KPI ribbon, source-bound annual trends, amount / positive-base index modes, exact monetary-source dialog, independent source page numbers and annual financial table.
- A dedicated `/financial-comparison` route for the 12-company paired-node figure and numerical view. Existing `/compare` evidence-question workflow remains available.
- Report center with seven annual accents, bordered directory, company/industry/year filtering before 12-item paging, selected report preview and unchanged document reader locators.
- Existing native GET financial analysis form, account/CSRF behavior, metrics, evidence retrieval, quarantined records and missing-value gaps retained.
- Runtime company data and report inventory come from existing APIs. The design mockup catalog and financial snapshot are not runtime imports.

## Local verification

- `npm test --prefix frontend`: 95 tests, 95 pass, 0 fail. New relative-trend cases include positive source-bound base, legitimate zero values, negative subsequent values, missing points, wrong units and unverified bases.
- `npm run build --prefix frontend`: production Next.js build, type validation and static generation succeed. Static page generation completes at 16/16, and the dedicated financial comparison route is included.
- `scripts/verify_institutional_ui.py`: production standalone server, isolated browser context and explicitly intercepted fixture APIs only; no production account/database writes.
- Browser checks cover annual accents, complete-catalog filters, source/reader binding, index and amount modes, original amount precision, multiple source pages, native analysis GET action, missing and quarantined company isolation, comparison pagination and data view, dark theme, collapse and ordinary search cursor.
- Company, report, comparison, company-library and login pages checked at 1740 / 1300 / 1024 / 760 / 390 / 320 px; no document horizontal overflow. Report center checked at 200% CSS zoom. Mobile report preview and navigation checked.
- Deployment shell passes `bash -n`; source package is generated from an immutable commit and read back to verify all files and hashes.

## ECS publication

Use `deploy/ecs/install-institutional-frontend-offline.sh` from the verified frontend-only package. It uses the existing research-desk deployment lock, requires 2 GiB free disk and 700 MiB available memory, and stages/tests/builds before stopping the frontend. It keeps the previous `.next` and content-hashed static assets, restores the old build if the switch/check fails, and checks Nginx routes and CSS/JS responses after publication. It does not acquire reports, import financials, modify the backend/database, delete releases or change Nginx configuration.

The ECS SSH connection to `120.24.108.60:22` timed out during preparation. Consequently this document records local readiness, not online deployment success. Online acceptance requires the installer success log, active frontend service and the package's exact `SOURCE_REVISION` in `/opt/finsentinel/frontend/.next/SOURCE_REVISION`.
