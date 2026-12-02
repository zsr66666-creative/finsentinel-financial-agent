# Approved financial comparison workspace

Design: remove the audit-overview report-card directory, unify alerts/comparison/evidence; 12-row alert and company pagination. Preserve cream/purple shell. Large native SVG paired bars, three-year bars, symlog scatter with separated labels/leader lines. Decimal source amounts and provenance are authoritative; SVG positions use approximate numbers only. Quarantine 000425/002600 pending source table review. No invented metrics or risk inference.

1. Add failing source-bound comparison API tests, then builder + protected GET route.
2. Add comparison component, accessible paging and evidence selection; integrate overview and scope styles.
3. Run backend/frontend checks, build, responsive browser regression and visual inspection.
4. Commit/package, upload and deploy via existing ECS installer/locks; verify revision, five services, new endpoint and HTTPS.

Acceptance: 29 source-linked companies / 2 quarantines for current corpus; no numeric quarantine values, exact Decimal delta, base<=0 has no YoY; 12 per page, retained source links, no page overflow or label/dot collisions. Production deployment requires success marker and live checks.
