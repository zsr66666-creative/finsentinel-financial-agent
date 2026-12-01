# Implementation Plan: Pixel-style portal redesign

1. Rebuild `frontend/src/components/portal-shell.tsx` navigation and chrome, preserving search, session, catalog, theme, and mobile behavior. Add semantic links for overview, companies, reports, evidence, compare, audit/review/data-quality routes, and personal routes.
2. Replace the portal style layer in `frontend/src/app/portal.css` with the lilac product palette, fixed sidebar/topbar/workspace geometry, KPI/card/grid primitives, toolbar controls, responsive breakpoints, and reduced-motion states. Keep legacy component selectors as compatibility aliases during migration.
3. Refactor `frontend/src/components/research-portal.tsx` overview and library views to use dashboard KPI tiles, coverage/activity panels, and a three-column company card grid backed only by catalog data.
4. Refactor `frontend/src/app/companies/[companyId]/page.tsx`, reports, evidence, and compare page outer layouts to the new workspace primitives while leaving financial analysis, reader, and request handlers intact.
5. Add focused frontend contract tests for route mounting and catalog-derived KPI/card rendering, then run the full test suite, TypeScript, and production build.
6. Commit the redesign and create the ECS offline package with source revision and SHA-256; report local verification separately from ECS deployment.
